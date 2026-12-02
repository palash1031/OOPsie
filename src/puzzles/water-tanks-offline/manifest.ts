// Incident #176: Reclaim can't reach any of its tanks.
// Cause: station.loadConfig() in config.js sets the API base to '/api/water/', with
// a slash at the end, and every endpoint adds its own: api + '/tanks'. So every
// request goes to a path like /api/water//tanks, and Earth has no route for any of
// them: the tanks, the filter schedule and the dispenser all get 404s.
// Principal fix: api: '/api/water' (1 token).
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Reclaim's three parts call Earth in parallel as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The tank tiles: 'reading' until Earth answers, then 'ok' or 'unreachable'. */
const tankState = () => document.querySelector<HTMLElement>('#reclaim .tanks')?.dataset.state ?? '';

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-tanks-offline',
  scripts: ['config.js', 'reclaim.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    // Each part of Reclaim warns when Earth has no route for it: three 404s at boot.
    { level: 'warn', text: /^reclaim › (tank readings unavailable|filter schedule unavailable|dispenser offline) \(404\): No such route on Earth: / },
    // And when Earth turns it down for anything else.
    { level: 'warn', text: /^reclaim › (tank readings unavailable|filter schedule unavailable|dispenser offline) \(\d+\): / },
  ],

  seedStorage: {
    'water.cups': JSON.stringify({ coffee: 250, tea: 300 }),
    'water.prefs': JSON.stringify({ units: 'L' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.loadConfig'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one slash',
    where: 'config.js › station.loadConfig',
    diff: [
      { kind: '-', text: "      api: '/api/water/'," },
      { kind: '+', text: "      api: '/api/water'," },
    ],
    explanation:
      'Reclaim builds every address from one base, and every endpoint starts with its own slash: api + \'/tanks\'. ' +
      'With a slash on the end of the base as well, every request went to a path like /api/water//tanks, and Earth has no route for any of them. ' +
      'Taking the slash off the base fixes the tanks, the filter schedule and the dispenser at once. Patching one endpoint leaves the others calling routes that don’t exist.',
  },

  healed: 'Reclaim can reach its tanks.',
  prTitle: 'fix(water): drop the trailing slash from the API base',
  reviewOpener: 'One slash each. The tanks answered right away.',
  trail: [
    {
      tool: 'Network',
      title: 'The clue',
      detail: 'Every request is a 404: No such route on Earth: /api/water//tanks, with two slashes in a row',
      sites: ['fn:station.water.loadSchedule', 'fn:station.water.loadTanks', 'fn:station.water.pour'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'loadConfig sets the API base to /api/water/, and every endpoint adds a slash of its own',
      sites: ['fn:station.loadConfig'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the tanks, one way or the other.
  booted() {
    return ['ok', 'unreachable'].includes(tankState());
  },

  // The tanks can't be read.
  symptomPresent() {
    return tankState() !== 'ok';
  },

  hiddenTests: [
    {
      name: 'The tank levels load',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('tanks')).length > 0),
    },
    {
      name: 'The filter schedule loads',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('filters')).some((entry) => entry.id === 'C-4')),
    },
    {
      name: 'A cup is poured',
      async run(ctx) {
        const id = ctx.uid('CUP');
        try {
          await station().water.pour({ id, crew: 'KIP', drink: 'water', ml: 250 });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('dispense')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. Every Reclaim request fails the same way. What do their URLs have in common?' },
    {
      text: 'Quack. Open the failing tanks request in Network and read its Request URL.',
      show: { panel: 'network', request: '/api/water//tanks' },
    },
    {
      text:
        'Quack. Let’s read it. The URL is /api/water//tanks, with two slashes in a row, and Earth answers 404: ' +
        'No such route on Earth: /api/water//tanks. The base ends in a slash and the path starts with one.',
      show: { panel: 'network', request: '/api/water//tanks' },
    },
    {
      text: 'Quack. Find where Reclaim keeps the base of its API address. Everything is built from it.',
      show: { panel: 'sources', file: 'config.js' },
    },
    {
      text: 'Quack. station.loadConfig in config.js sets api to /api/water/ with a slash at the end. Every endpoint adds its own.',
      show: { panel: 'sources', file: 'config.js', fn: 'station.loadConfig' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 06:30:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Reclaim is calling routes we have never heard of.' },
    {
      afterMs: 4800,
      who: 'ENG TOLL 06:30:37',
      color: '#9FB3D9',
      text: 'Kip moved the API base into config so it is all in one place. Now it is wrong in one place.',
    },
    { afterMs: 10400, who: 'kip 06:31:02', color: '#C3B1FF', text: 'i put a slash on the end so it looks like a folder' },
  ],

  verify: {
    reference: {
      name: 'Drop the trailing slash from the API base',
      actions: [{ edit: 'config.js', find: "api: '/api/water/'", replace: "api: '/api/water'" }],
      expect: 'clean',
      sites: ['fn:station.loadConfig'],
    },
    tempting: {
      name: 'Drop the slash from the tanks request only',
      actions: [{ edit: 'reclaim.js', find: "station.config.water.api + '/tanks'", replace: "station.config.water.api + 'tanks'" }],
      expect: 'mitigated',
      failed: ['A cup is poured', 'The filter schedule loads'],
    },
    heavy: {
      name: 'Collapse the double slash at every request',
      actions: [
        { edit: 'reclaim.js', find: "fetch(station.config.water.api + '/tanks')", replace: "fetch((station.config.water.api + '/tanks').replace('//', '/'))" },
        {
          edit: 'reclaim.js',
          find: "fetch(station.config.water.api + '/filters/next')",
          replace: "fetch((station.config.water.api + '/filters/next').replace('//', '/'))",
        },
        { edit: 'reclaim.js', find: "fetch(station.config.water.api + '/dispense', {", replace: "fetch((station.config.water.api + '/dispense').replace('//', '/'), {" },
      ],
      expect: 'fixed',
      sites: ['fn:station.water.loadSchedule', 'fn:station.water.loadTanks', 'fn:station.water.pour'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
