// The rotation, read from Node for the scripts (schedule, snapshot's runway,
// new-incident). Vite's module runner loads src/puzzles/rotation.ts as the game
// does, finding every meta with import.meta.glob, so there's one source of truth.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

export const root = fileURLToPath(new URL('..', import.meta.url));

let loaded;
/** src/puzzles/rotation.ts: METAS, airDate, incidentFor, CATALOGUE_START and the rest. */
export async function loadRotation() {
  loaded ??= runnerImport(join(root, 'src/puzzles/rotation.ts'), { root, configFile: false, logLevel: 'error' }).then((r) => r.module);
  return loaded;
}

const pad = (n) => String(n).padStart(2, '0');
/** Today's local date, YYYY-MM-DD: a shift day. */
export const localDay = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** "Wed 2 Dec 2026" */
export function longDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/,/g, '');
}

/** The number planned for a day: the one its date falls on from CATALOGUE_START. */
export const plannedNumber = (rotation, day) =>
  rotation.FIRST_NUMBER + Math.round((Date.parse(day + 'T00:00:00Z') - Date.parse(rotation.CATALOGUE_START + 'T00:00:00Z')) / 86_400_000);

/** How many days after `today` in a row have a new incident merged, and a one-line warning about the first one that doesn't. */
export async function runway(today = localDay()) {
  const rotation = await loadRotation();
  let days = 0;
  let day = addDays(today, 1);
  while (!rotation.incidentFor(day).rerun && days < 3650) {
    days++;
    day = addDays(day, 1);
  }
  const rerun = rotation.metaFor(rotation.incidentFor(day).id);
  const planned = plannedNumber(rotation, day);
  const why = planned >= rotation.FIRST_NUMBER ? `#${planned} isn't merged` : 'nothing airs then';
  return {
    days,
    warning:
      `runway: ${days} day${days === 1 ? '' : 's'} of new incidents merged after today. ` +
      `${longDay(day)} reruns #${rerun.number} (${why}). Merge each incident before its air date (npm run schedule).`,
  };
}
