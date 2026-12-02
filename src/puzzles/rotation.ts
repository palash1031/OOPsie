// The daily rotation: which incident Mission Control pages on a shift day.
//
// A shift day is the local date (src/ui/stats.ts), so everyone on the same date
// gets the same incident, Wordle-style. Each incident's air date comes from its
// own meta: its number, counted on from CATALOGUE_START, unless its meta re-dates
// it. A day with nothing merged airing on it reruns an earlier incident, so there
// is never a day without a page.
//
// Nothing else in the game picks an incident, and nothing lists them by hand:
// every src/puzzles/<id>/meta.ts is found by its file name. Adding an incident
// only adds files.
import type { IncidentMeta } from '../engine/types';
import { addDays, daysBetween, shiftDay } from '../ui/stats';

/** The first shift day, which pages #142. Reruns count their days from here. */
export const LAUNCH = '2026-12-01';

/**
 * The day #143 airs. #144 airs the day after, and so on: an incident airs on
 * CATALOGUE_START + (number − 143) days. Set once, when the rotation ships.
 * Incident PRs never change it: one that misses its day re-dates itself with
 * `date` in its own meta.ts.
 */
export const CATALOGUE_START = '2026-12-02';

/** The number that airs on CATALOGUE_START. */
export const FIRST_NUMBER = 143;

/** Every incident in this build, lowest number first. Metas carry no answers, so the home page can bundle them all. */
export const METAS: readonly IncidentMeta[] = Object.values(
  import.meta.glob<IncidentMeta>('./*/meta.ts', { eager: true, import: 'meta' }),
).sort((a, b) => a.number - b.number);

/** The day an incident airs: its own date if it was re-dated, otherwise the day its number falls on. */
export function airDate(meta: Pick<IncidentMeta, 'number' | 'date'>): string {
  return meta.date ?? addDays(CATALOGUE_START, meta.number - FIRST_NUMBER);
}

/** The day a number falls on, merged or not. */
export const plannedDate = (number: number): string => addDays(CATALOGUE_START, number - FIRST_NUMBER);

export interface Paged {
  id: string;
  /** Nothing new airs that day, so this is an earlier incident again. It counts like any other day. */
  rerun: boolean;
}

/**
 * The incident a day pages, from these metas:
 * - the incident airing that day;
 * - otherwise a rerun: of the incidents that aired before that day, sorted by
 *   number, the one at daysBetween(LAUNCH, day) mod their count;
 * - before anything has aired, the first incident.
 * A day's rerun only changes if an incident airing before it merges after it,
 * so merge each incident before its air date.
 */
export function pageFor(day: string, metas: readonly IncidentMeta[]): Paged {
  const sorted = [...metas].sort((a, b) => a.number - b.number);
  if (!sorted.length) throw new Error('No incidents: every incident needs a src/puzzles/<id>/meta.ts');
  const airing = sorted.find((meta) => airDate(meta) === day);
  if (airing) return { id: airing.id, rerun: false };
  const pool = sorted.filter((meta) => airDate(meta) < day);
  if (!pool.length) return { id: sorted[0].id, rerun: false };
  const n = daysBetween(LAUNCH, day);
  return { id: pool[((n % pool.length) + pool.length) % pool.length].id, rerun: true };
}

/** The incident Mission Control pages on this shift day. */
export const incidentFor = (day: string): Paged => pageFor(day, METAS);

export const metaFor = (id: string): IncidentMeta | undefined => METAS.find((meta) => meta.id === id);

/** The incident page's URL. */
export const playUrl = (id: string): string => '/play/?incident=' + encodeURIComponent(id);

/** Dev and e2e builds let tests and authors play any incident and pin the date. */
export const testBuild = (): boolean => import.meta.env.DEV || import.meta.env.MODE === 'e2e';

/**
 * sessionStorage key that pins "today" (YYYY-MM-DD) in dev and e2e builds, so
 * tests don't depend on the real date. Production ignores it. The service
 * worker's clock isn't faked (Playwright's fake clock can't reach it), so only
 * the date moves, never the time.
 */
export const TODAY_KEY = 'oopsie:today';

/** Today's shift day: the local date, or the pinned date in dev and e2e builds. */
export function today(now = Date.now()): string {
  if (testBuild()) {
    try {
      const pinned = sessionStorage.getItem(TODAY_KEY);
      if (pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned)) return pinned;
    } catch {
      // No sessionStorage (Node, or blocked): the real date.
    }
  }
  return shiftDay(now);
}

export interface Admission {
  id: string;
  /** A future incident in a production build: "This page hasn't landed yet." */
  refused: boolean;
}

/**
 * What the play page may load for ?incident=<requested> on `day`: today's
 * incident, an incident with an open round (yesterday's, say), or one that has
 * already aired, which plays as practice. A future incident is refused, except
 * in dev and e2e builds. No id, or an unknown one, means today's.
 */
export function admit(
  requested: string | null,
  day: string,
  o: { hasOpenRound(id: string): boolean; anything: boolean },
  metas: readonly IncidentMeta[] = METAS,
): Admission {
  const todays = pageFor(day, metas).id;
  const meta = requested ? metas.find((m) => m.id === requested) : undefined;
  if (!meta) return { id: todays, refused: false };
  const allowed = meta.id === todays || o.anything || o.hasOpenRound(meta.id) || airDate(meta) <= day;
  return { id: meta.id, refused: !allowed };
}
