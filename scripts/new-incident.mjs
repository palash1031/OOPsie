// npm run new-incident <module>-<slug> <number>
//
// Scaffolds the four things an incident is made of, and nothing else:
//   public/station/<id>/       copied from the module's newest incident (a starter app if it has none)
//   public/ground/<id>.js      Earth's side, copied the same way
//   src/puzzles/<id>/meta.ts   the page: number, module, title (no answers)
//   src/puzzles/<id>/manifest.ts
// The copy still has the old incident's bug planted: take it out, then plant yours.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRotation, longDay, root } from './catalogue.mjs';

/** The eight modules and their apps (INCIDENTS.md §4.1). */
const MODULES = {
  life: { module: 'Life Support', app: 'Atmo', rootId: 'atmo', logic: 'atmo.js', api: '/api/atmo' },
  water: { module: 'Water Recycling', app: 'Reclaim', rootId: 'reclaim', logic: 'reclaim.js', api: '/api/water' },
  nav: { module: 'Propulsion & Nav', app: 'Helm', rootId: 'helm', logic: 'helm.js', api: '/api/nav' },
  comms: { module: 'Comms', app: 'Ground Link', rootId: 'ground-link', logic: 'comms.js', api: '/api/comms' },
  power: { module: 'Power', app: 'Gridline', rootId: 'gridline', logic: 'power.js', api: '/api/power' },
  airlock: { module: 'Airlock & Docking', app: 'Dockmaster', rootId: 'dockmaster', logic: 'dock.js', api: '/api/dock' },
  crew: { module: 'Crew & Medical', app: 'Sickbay', rootId: 'sickbay', logic: 'med.js', api: '/api/med' },
  cargo: { module: 'Cargo', app: 'Stowage', rootId: 'stowage', logic: 'cargo.js', api: '/api/cargo' },
};

const [id, numberText] = process.argv.slice(2);
const key = id?.split('-')[0];
const number = Number(numberText);
const fail = (message) => {
  console.error('new-incident: ' + message);
  process.exit(1);
};
if (!id || !numberText) fail('usage: npm run new-incident <module>-<slug> <number>, e.g. npm run new-incident nav-fuel-reserve 159');
if (!MODULES[key] || !/^[a-z]+-[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail(`the id starts with a module (${Object.keys(MODULES).join(', ')}), then a slug: nav-fuel-reserve`);
if (!Number.isInteger(number) || number <= 142) fail('the number is a whole number above 142');

const rotation = await loadRotation();
const taken = rotation.METAS.find((meta) => meta.number === number || meta.id === id);
if (taken) fail(`#${taken.number} ${taken.id} is already taken`);
const paths = {
  station: join(root, 'public/station', id),
  ground: join(root, 'public/ground', id + '.js'),
  puzzle: join(root, 'src/puzzles', id),
};
if (Object.values(paths).some((path) => existsSync(path))) fail(`${id} already has files`);

const app = MODULES[key];
const source = rotation.METAS.filter((meta) => meta.stationModule === key).sort((a, b) => b.number - a.number)[0];
mkdirSync(paths.puzzle, { recursive: true });

if (source) {
  cpSync(join(root, 'public/station', source.id), paths.station, { recursive: true });
  const ground = readFileSync(join(root, 'public/ground', source.id + '.js'), 'utf8');
  writeFileSync(paths.ground, ground.replaceAll(source.id, id).replace(/\(#\d+\)/, `(#${number})`));
  const manifest = readFileSync(join(root, 'src/puzzles', source.id, 'manifest.ts'), 'utf8');
  writeFileSync(
    join(paths.puzzle, 'manifest.ts'),
    `// TODO: this is #${source.number}'s manifest, copied. Rewrite it for #${number}: the seed, fix sites, the\n` +
      `// reference fix, checks, hints, story and verify paths (INCIDENTS.md §2.4, §3.1, §4.1).\n` +
      manifest.replaceAll(`'${source.id}'`, `'${id}'`).replaceAll(`/station/${source.id}/`, `/station/${id}/`),
  );
} else {
  starterApp();
  writeFileSync(
    paths.ground,
    `// Earth's side of ${id} (#${number}). One ground.incident call and nothing else at the top level:\n` +
      `// every handler file shares the service worker's global scope.\n` +
      `ground.incident('${id}', {\n` +
      `  'GET ${app.api}/status': (req, g) => g.json(200, { ok: true }),\n` +
      `});\n`,
  );
  writeFileSync(join(paths.puzzle, 'manifest.ts'), starterManifest());
}

writeFileSync(
  join(paths.puzzle, 'meta.ts'),
  `// Incident #${number}: what the home page shows. No answers here: the lint fails any other field.\n` +
    `import type { IncidentMeta } from '../../engine/types';\n\n` +
    `export const meta: IncidentMeta = {\n` +
    `  id: '${id}',\n` +
    `  number: ${number},\n` +
    `  sev: 'SEV-3',\n` +
    `  module: '${app.module.replace(/'/g, "\\'")}',\n` +
    `  stationModule: '${key}',\n` +
    `  title: 'TODO: the symptom, as the page says it',\n` +
    `  failure: 'TODO: two or three words',\n` +
    `  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:00', crewAffected: 'TODO' },\n` +
    `  captions: {\n` +
    `    repaired: 'TODO: ${app.module} is back. Every module is green until the next page.',\n` +
    `    mitigated: 'TODO: The bug is still in there. ${app.module} will hold, mostly.',\n` +
    `  },\n` +
    `};\n`,
);

console.log(`new-incident: #${number} ${id} (${app.module}, ${app.app}), airing ${longDay(rotation.plannedDate(number))} with the current catalogue start.`);
console.log(source ? `Copied from #${source.number} ${source.id}. Its bug is still planted in public/station/${id}/: take it out, then plant yours.` : `${app.app} has no incident yet, so this is a starter app: build it out.`);
console.log(`Next: write the bug, Earth's side and the manifest; npm test; INCIDENT=${id} npm run test:e2e -- incidents; npm run check-incident-pr.`);

function starterApp() {
  mkdirSync(paths.station, { recursive: true });
  const files = {
    'config.js':
      `// Station Localhost: shared configuration.\nwindow.station = window.station || {};\n\n` +
      `station.loadConfig = function loadConfig() {\n  return { ${key}: { endpoint: '${app.api}' } };\n};\n`,
    [app.logic]:
      `// ${app.app}: the ${app.module} module's logic.\nstation.${key} = {\n  async load() {\n` +
      `    const response = await fetch(station.config.${key}.endpoint + '/status');\n` +
      `    if (!response.ok) throw new Error('${key} › ground answered ' + response.status);\n    return response.json();\n  },\n};\n`,
    'ui.js':
      `// ${app.app}'s screen. mount() draws it once; render() redraws the live part.\nstation.ui = {\n  root: null,\n\n` +
      `  mount(root) {\n    this.root = root;\n    root.innerHTML = '<header class="head"><h1>${app.app}</h1><p>${app.module} module, Station Localhost</p></header><div class="live"></div>';\n  },\n\n` +
      `  render(state) {\n    this.root.dataset.status = state.ok ? 'ok' : 'broken';\n  },\n};\n`,
    'boot.js':
      `// Boot sequence. Mission Control calls station.boot() once the ground link is up.\nstation.boot = function boot() {\n` +
      `  station.config = station.loadConfig();\n  station.ui.mount(document.getElementById('${app.rootId}'));\n` +
      `  station.${key}.load().then((state) => station.ui.render(state));\n};\n`,
    'station.css':
      `/* ${app.app}, the ${app.module} module's screen. Green border while healthy, red when broken. */\n#${app.rootId} {\n` +
      `  --accent: #5EE08F;\n  display: flex;\n  flex-direction: column;\n  gap: 18px;\n  padding: clamp(18px, 2.4vw, 28px);\n` +
      `  border-radius: 22px;\n  border: 2px solid var(--accent);\n  background: #0F1626;\n  color: #E8ECF4;\n` +
      `  font: 16px/1.5 'Chakra Petch', system-ui, sans-serif;\n}\n#${app.rootId}[data-status="broken"] { --accent: #FF6B6B; }\n` +
      `#${app.rootId} h1 { margin: 0; font: 400 32px/1.05 'Pixelify Sans', system-ui, sans-serif; }\n`,
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(join(paths.station, file), text);
}

function starterManifest() {
  return `// Incident #${number}. TODO: the cause and the Principal fix, in a line or two (the file is the answer anyway).
import type { PuzzleManifest } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: '${id}',
  scripts: ['config.js', '${app.logic}', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: '${app.app}', rootId: '${app.rootId}', comment: 'TODO: one dry joke, seen only in the browser’s own Elements.' },
  clues: [],
  seedStorage: { 'crew.prefs': JSON.stringify({ units: 'metric' }), 'ui.theme': 'dark' },
  fixSites: [],
  referenceFixSize: 0,
  reference: { headline: 'TODO', where: 'TODO', diff: [], explanation: 'TODO' },
  healed: 'TODO',
  prTitle: 'fix(${key}): TODO',
  reviewOpener: 'TODO',
  trail: [],
  duck: { intro: 'Quack. TODO', healed: 'Quack! Lights are back. Was that the cause, or just the symptom?' },
  booted: () => !!document.querySelector('#${app.rootId} .head'),
  symptomPresent: () => document.getElementById('${app.rootId}')?.dataset.status !== 'ok',
  hiddenTests: [],
  hints: [],
  story: [],
  verify: {
    reference: { name: 'TODO', actions: [], expect: 'clean' },
    tempting: { name: 'TODO', actions: [], expect: 'mitigated', failed: [] },
    heavy: { name: 'TODO', actions: [{ clearStorage: true }], expect: 'fixed', reasons: [/side effects/] },
  },
};

void station;
`;
}
