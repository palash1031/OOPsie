// Shifts, streaks and uptime. A shift day is the local date; Mission Control
// pages at midnight. Which incident a day pages is src/puzzles/rotation.ts.
import type { Outcome, Rank } from '../engine/grade';
import { HINT_PENALTY_MS, RANKS, rankFor } from '../engine/grade';
import type { GradeReport } from '../engine/types';
import { kvGet, kvSet } from './store';

export type { Outcome };

export const SHIFT_START_HOUR = 0;
const HISTORY_KEY = 'history';
const KEEP_DAYS = 400;

export interface ShiftRecord {
  id: string;
  /** Shift day, YYYY-MM-DD. */
  day: string;
  incident: string;
  practice: boolean;
  /** Paged on a day with nothing new, so Mission Control reran an older incident. Still counts. */
  rerun?: boolean;
  outcome: Outcome;
  /** Every outcome has one: a won't fix is Fired. */
  rank: Rank;
  elapsedMs: number;
  hints: number;
  report: GradeReport | null;
  at: number;
}

/** A record as stored. Won't fixes saved before Fired existed have no rank. */
export type StoredShiftRecord = Omit<ShiftRecord, 'rank'> & { rank: Rank | null };

/** The grader's time for a shipped PR; for a won't fix, when you gave up plus a minute per hint. */
export const gradedMsOf = (record: Pick<ShiftRecord, 'report' | 'elapsedMs' | 'hints'>): number =>
  record.report?.time.gradedMs ?? record.elapsedMs + record.hints * HINT_PENALTY_MS;

/** Fills in a missing rank from the rubric, so an old won't fix reads as Fired. */
export function upgradeRecord(record: StoredShiftRecord): ShiftRecord {
  return record.rank ? (record as ShiftRecord) : { ...record, rank: rankFor(record.outcome, gradedMsOf(record)) };
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayString = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

export function shiftDay(now: number): string {
  const d = new Date(now);
  if (d.getHours() < SHIFT_START_HOUR) d.setDate(d.getDate() - 1);
  return dayString(d);
}

export function nextPageAt(now: number): number {
  const d = new Date(now);
  d.setHours(SHIFT_START_HOUR, 0, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayString(new Date(y, m - 1, d + n, 12));
}

export function daysBetween(from: string, to: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** A shift day: resolved, mitigated, fired (closed as won't fix), missed, or before your first shift. */
export type DayMark = 'ok' | 'mit' | 'fired' | 'miss' | 'none';

export interface StatsSummary {
  streak: number;
  /** True when today's shift extended the streak. */
  streakUp: boolean;
  /** Share of shift days with a shipped PR since you started, over the last 90 days. Null before your first shift. */
  uptime: number | null;
  usualRank: Rank | null;
  /** The last 30 shift days, oldest first; the last entry is today. */
  last30: DayMark[];
  today: ShiftRecord | null;
}

const shipped = (r: ShiftRecord | undefined) => !!r && r.outcome !== 'wontfix';

/** Pure: everything the splash and debrief show, from the official (non-practice) records. */
export function summarize(history: ShiftRecord[], today: string): StatsSummary {
  const byDay = new Map<string, ShiftRecord>();
  for (const record of history) if (!record.practice && !byDay.has(record.day)) byDay.set(record.day, record);
  const todayRecord = byDay.get(today) ?? null;

  let streak = 0;
  let day = shipped(todayRecord ?? undefined) ? today : addDays(today, -1);
  while (shipped(byDay.get(day))) {
    streak++;
    day = addDays(day, -1);
  }

  const days = [...byDay.keys()].sort();
  let uptime: number | null = null;
  if (days.length) {
    const end = todayRecord ? today : addDays(today, -1);
    const first = days[0] > addDays(end, -89) ? days[0] : addDays(end, -89);
    const span = daysBetween(first, end) + 1;
    if (span > 0) {
      let up = 0;
      for (let i = 0; i < span; i++) if (shipped(byDay.get(addDays(first, i)))) up++;
      uptime = Math.round((up / span) * 100);
    }
  }

  // Your last 30 official ranks, Fired included.
  const ranked = history
    .filter((r) => !r.practice)
    .sort((a, b) => b.at - a.at)
    .slice(0, 30)
    .map((r) => RANKS.indexOf(r.rank))
    .sort((a, b) => a - b);
  const usualRank = ranked.length ? RANKS[ranked[Math.floor((ranked.length - 1) / 2)]] : null;

  const last30: DayMark[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = addDays(today, -i);
    const r = byDay.get(d);
    if (r) last30.push(r.outcome === 'mitigated' ? 'mit' : r.outcome === 'wontfix' ? 'fired' : 'ok');
    else last30.push(days.length && d > days[0] && d < today ? 'miss' : 'none');
  }

  return { streak, streakUp: shipped(todayRecord ?? undefined), uptime, usualRank, last30, today: todayRecord };
}

export async function loadHistory(): Promise<ShiftRecord[]> {
  return ((await kvGet<StoredShiftRecord[]>(HISTORY_KEY)) ?? []).map(upgradeRecord);
}

/** Saves an official shift. The first result of a day stands; practice runs aren't recorded. */
export async function recordShift(record: ShiftRecord): Promise<void> {
  if (record.practice) return;
  const history = await loadHistory();
  if (history.some((r) => r.day === record.day && !r.practice)) return;
  const cutoff = addDays(record.day, -KEEP_DAYS);
  await kvSet(HISTORY_KEY, [...history.filter((r) => r.day >= cutoff), record]);
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
  return h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return pad(Math.floor(total / 3600)) + ':' + pad(Math.floor(total / 60) % 60) + ':' + pad(total % 60);
}
