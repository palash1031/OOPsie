// One incident attempt. Lives in sessionStorage so it survives reloads (every
// save restarts the station, and so does the deploy) but not a new tab.
import { upgradeRecord, type ShiftRecord } from '../ui/stats';
import type { GradeReport } from './types';

export interface Session {
  puzzle: string;
  /** Shift day this attempt belongs to (YYYY-MM-DD). */
  day: string;
  /** A replay after today's official result, or an incident that isn't today's: not recorded. */
  practice: boolean;
  /** Paged on a day with nothing new: Mission Control reran this older incident. It still counts. */
  rerun: boolean;
  /** When the player copied the page. The clock runs from here. */
  startedAt: number;
  hints: number;
  seeded: boolean;
  storyTold: boolean;
  duckReacted: boolean;
  /** What the duck last said, so a restart doesn't reset it. */
  duckLine: { text: string; meta: string; mood: 'calm' | 'panic' | 'happy' } | null;
  /** Saved file contents, by file name. Only files that differ from the original. */
  edits: Record<string, string>;
  /** Unsaved editor buffers, by file name. */
  drafts: Record<string, string>;
  openFile: string | null;
  /** The in-game DevTools tab that was open. */
  devtoolsTab: 'elements' | 'console' | 'sources' | 'network' | 'application';
  /** Cursor and scroll of the open file, restored after a restart. */
  editorPosition: { file: string; anchor: number; scrollTop: number } | null;
  /**
   * This round's localStorage, put aside while another incident's round had the
   * station (localStorage holds one station at a time). Restored when this round
   * loads again. See claimStation in station.ts.
   */
  stash: Record<string, string> | null;
  /** Set when the PR is opened. Grading runs after the station restarts from the PR. */
  deploy: { at: number } | null;
  wontfix: { at: number } | null;
  report: GradeReport | null;
  record: ShiftRecord | null;
  view: 'review' | 'debrief';
}

const PREFIX = 'oopsie:session:';
const keyFor = (puzzle: string) => PREFIX + puzzle;

const fresh = (puzzle: string, now: number, day: string, practice: boolean, rerun = false): Session => ({
  puzzle,
  day,
  practice,
  rerun,
  startedAt: now,
  hints: 0,
  seeded: false,
  storyTold: false,
  duckReacted: false,
  duckLine: null,
  edits: {},
  drafts: {},
  openFile: null,
  devtoolsTab: 'console',
  editorPosition: null,
  stash: null,
  deploy: null,
  wontfix: null,
  report: null,
  record: null,
  view: 'review',
});

export function loadSession(puzzle: string): Session | null {
  try {
    const raw = sessionStorage.getItem(keyFor(puzzle));
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Session>;
    const session = { ...fresh(puzzle, Date.now(), '', false), ...saved };
    // A won't fix saved before Fired existed has no rank.
    if (session.record) session.record = upgradeRecord(session.record);
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    sessionStorage.setItem(keyFor(session.puzzle), JSON.stringify(session));
  } catch {
    // Storage can be full or blocked; the round still works, it just won't survive a reload.
  }
}

export function startSession(puzzle: string, now: number, options: { day: string; practice: boolean; rerun?: boolean }): Session {
  const session = fresh(puzzle, now, options.day, options.practice, options.rerun ?? false);
  saveSession(session);
  return session;
}

export const finished = (session: Session | null): boolean => !!session && !!(session.report || session.wontfix);

/** Every round this tab has that isn't finished (any incident, any day), the most recently started first. */
export function openSessions(): Session[] {
  const open: Session[] = [];
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const session = loadSession(key.slice(PREFIX.length));
      if (session && !finished(session)) open.push(session);
    }
  } catch {
    // Storage blocked: no rounds to resume.
  }
  return open.sort((a, b) => b.startedAt - a.startedAt);
}
