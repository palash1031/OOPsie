// Incident #170: Earth rejects Toll's suit telemetry as "from the future".
// Cause: station.clock in localStorage holds {"offsetMs":3600000,"source":"manual"}:
// during the solar flare, Kip set the station clock by his watch. station.clock.now()
// returns Date.now() plus that offset, and it stamps every request to Earth, in its
// X-Station-Time header and its at field. Earth allows 30 s of skew, so it turns
// down the suit's telemetry and the hatch log alike.
// Principal fix: set offsetMs back to 0 in station.clock. Deleting the key is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the suit and the hatch log report as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-eva-telemetry',
  scripts: ['config.js', 'clock.js', 'eva.js', 'dock.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. Station time is UTC. Kip’s watch is not UTC.' },
  clues: [
    { level: 'warn', text: /^dockmaster › (suit telemetry|hatch log) rejected \(409\): (Reading|Hatch log) from the (future|past): clock skew -?\d+ s exceeds 30 s$/ },
  ],

  seedStorage: {
    // Kip set the station clock by his watch during the solar flare.
    'station.clock': JSON.stringify({ offsetMs: 3600000, source: 'manual' }),
    'airlock.suits': JSON.stringify([{ id: 'EMU-2', owner: 'TOLL' }]),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['storage:station.clock'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one stored value',
    where: 'localStorage › station.clock',
    diff: [
      { kind: '-', text: 'station.clock: {"offsetMs":3600000,"source":"manual"}' },
      { kind: '+', text: 'station.clock: {"offsetMs":0,"source":"manual"}' },
    ],
    explanation:
      'During the solar flare, Kip set the station clock by his watch and saved a correction of 3600000 ms, one hour, in station.clock. ' +
      'station.clock.now() adds it to every time the station sends, so Earth saw the suit’s readings and the hatch log an hour in the future, and turned them down. ' +
      'Set the correction back to 0, or delete it, and everything that asks the station for the time is on Earth’s clock again, with no code change.',
  },

  healed: 'Suit telemetry is on time.',
  prTitle: 'fix(dock): reset the station clock offset',
  reviewOpener: 'Toll’s suit is reporting in the present, which is where he is.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/airlock/suits/telemetry gets a 409, Reading from the future: clock skew 3600 s exceeds 30 s, and its X-Station-Time is an hour after Earth’s Date',
      sites: ['fn:station.eva.send', 'fn:station.dock.logHatch'],
    },
    { tool: 'Sources', title: 'The clock', detail: 'clock.js: station.clock.now() adds a stored offset to Date.now()', sites: ['fn:station.clock.now'] },
    {
      tool: 'Application',
      title: 'Root cause',
      detail: 'station.clock holds offsetMs 3600000, set by hand during the flare',
      sites: ['storage:station.clock'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the suit's first reading, one way or the other.
  booted() {
    const state = document.querySelector<HTMLElement>('#dockmaster .telemetry')?.dataset.state;
    return state === 'live' || state === 'rejected';
  },

  symptomPresent() {
    return document.querySelector<HTMLElement>('#dockmaster .telemetry')?.dataset.state !== 'live';
  },

  hiddenTests: [
    {
      name: 'Toll’s suit telemetry reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('suit')).some((entry) => entry.data?.suit === 'EMU-2')),
    },
    {
      name: 'The hatch log reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('hatch')).length > 0),
    },
    {
      name: 'A fresh reading is on time',
      async run(ctx) {
        const id = ctx.uid('EMU-2');
        try {
          await station().eva.send(id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('suit')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says the readings come from the future. Whose clock is wrong?' },
    {
      text: 'Quack. Open a failing /api/airlock/suits/telemetry request. Compare the X-Station-Time request header with Earth’s Date response header.',
      show: { panel: 'network', request: '/api/airlock/suits/telemetry' },
    },
    {
      text:
        'Quack. Let’s read it. X-Station-Time is exactly one hour after Earth’s Date, and Earth answers 409, "Reading from the future: clock skew 3600 s exceeds 30 s". ' +
        'So the station adds an hour to every timestamp.',
      show: { panel: 'network', request: '/api/airlock/suits/telemetry' },
    },
    {
      text: 'Quack. Find where the station gets its time. It isn’t plain Date.now().',
      show: { panel: 'sources', file: 'clock.js', fn: 'station.clock.now' },
    },
    {
      text:
        'Quack. station.clock.now adds offsetMs from station.clock in localStorage, and Kip set it to 3600000, one hour, during the flare. ' +
        'Set it back to 0.',
      show: { panel: 'application', key: 'station.clock' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 15:02:11', color: '#6FD3FF', text: 'Localhost, Mission Control. Toll’s suit telemetry is stamped an hour from now. We would like it from now now.' },
    { afterMs: 4800, who: 'ENG TOLL 15:02:40', color: '#9FB3D9', text: 'My suit is in the present. I checked.' },
    { afterMs: 10400, who: 'kip 15:03:05', color: '#C3B1FF', text: 'during the flare the station clock drifted so i set it by my watch. my watch is right' },
  ],

  verify: {
    reference: {
      name: 'Set the clock offset back to 0',
      actions: [{ storage: 'station.clock', json: 'offsetMs', value: 0 }],
      expect: 'clean',
      sites: ['storage:station.clock'],
    },
    clean: [
      {
        name: 'Delete the clock offset',
        actions: [{ storage: 'station.clock', set: null }],
        expect: 'clean',
        sites: ['storage:station.clock'],
      },
    ],
    tempting: {
      name: 'Stamp the suit’s readings with Date.now()',
      actions: [{ edit: 'eva.js', find: 'const at = station.clock.now();', replace: 'const at = Date.now();' }],
      expect: 'mitigated',
      failed: ['The hatch log reaches Earth'],
    },
    heavy: {
      name: 'Clear all of localStorage',
      actions: [{ clearStorage: true }],
      expect: 'fixed',
      reasons: [/side effects/, /^Fix is \d+ tokens/],
    },
  },
};
