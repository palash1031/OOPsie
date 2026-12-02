// npm run schedule [YYYY-MM-DD]: today's incident, the next 14 days, and the
// last air date with an incident merged. Days with nothing merged show what
// Mission Control reruns instead. Reads the rotation the way the game does.
import { addDays, loadRotation, localDay, longDay, plannedNumber, runway } from './catalogue.mjs';

const today = process.argv[2] ?? localDay();
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error('Usage: npm run schedule [YYYY-MM-DD]');
  process.exit(1);
}
const rotation = await loadRotation();
const metas = rotation.METAS;
const label = (meta) => `#${meta.number} ${meta.id} (${meta.module})`;

console.log(`OOPsie rotation. Catalogue start ${longDay(rotation.CATALOGUE_START)}; ${metas.length} incident${metas.length === 1 ? '' : 's'} merged: ${metas.map((m) => '#' + m.number).join(', ')}.\n`);
for (let i = 0; i <= 14; i++) {
  const day = addDays(today, i);
  const paged = rotation.incidentFor(day);
  const meta = rotation.metaFor(paged.id);
  const planned = plannedNumber(rotation, day);
  const what = paged.rerun
    ? (planned >= rotation.FIRST_NUMBER ? `#${planned} not merged: ` : 'nothing airs: ') + `reruns ${label(meta)}`
    : `${label(meta)}  ${meta.title}`;
  console.log(`${i === 0 ? 'Today' : '     '}  ${longDay(day).padEnd(16)}  ${what}`);
}
const last = metas.reduce((latest, meta) => (rotation.airDate(meta) > rotation.airDate(latest) ? meta : latest));
console.log(`\nLast merged air date: ${longDay(rotation.airDate(last))} (#${last.number}).`);
console.log((await runway(today)).warning.replace(/^runway/, 'Runway'));
