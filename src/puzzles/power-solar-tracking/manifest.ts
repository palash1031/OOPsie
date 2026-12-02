// Incident #155: The solar arrays stopped following the Sun.
// Cause: station.power.start() calls this.schedule(this.track). That passes the
// track method on its own, so when the timers call it, this is the window, not
// station.power, and this.arrays.forEach throws every 6 s. Toll's Track now button
// calls station.power.track('button'), which keeps its object, so it works.
// Principal fix: this.schedule(() => this.track()) in start. .bind(this) is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

/** Polls Earth's log for up to 2 s: the first scheduled turn comes 1.5 s after boot. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Where Earth says the Sun is. Both arrays have a calibration offset of 0. */
const SUN = 132;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-solar-tracking',
  scripts: ['config.js', 'power.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [
    { level: 'error', text: /Cannot read properties of undefined \(reading 'forEach'\)/ },
    // Gridline warns when Earth turns down a report or a plan.
    { level: 'warn', text: /^gridline › / },
  ],

  seedStorage: {
    'power.arrays': JSON.stringify({ A: { offset: 0 }, B: { offset: 0 } }),
    'power.prefs': JSON.stringify({ view: 'arrays' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.start'],
  referenceFixSize: 5,
  reference: {
    headline: 'The Principal fix was one arrow function',
    where: 'power.js › station.power.start',
    diff: [
      { kind: '-', text: '    this.schedule(this.track);' },
      { kind: '+', text: '    this.schedule(() => this.track());' },
    ],
    explanation:
      'this.track is only the function. Handed to the scheduler on its own, the timers call it with nothing in front of it, ' +
      'so inside track this is the window, not station.power, and this.arrays is undefined. ' +
      'Toll’s Track now button calls station.power.track(), with its object, which is why it always worked. ' +
      'Wrapping the call in an arrow function, or binding it, keeps station.power as this on every scheduled turn.',
  },

  healed: 'The arrays are following the Sun again.',
  prTitle: 'fix(power): keep this when scheduling tracking',
  reviewOpener: 'The wings are awake, and the lights are back up.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Arrays A and B: Last tracked: never, and 1.4 kW of 3.1 kW', sites: [] },
    {
      tool: 'Console',
      title: 'First clue',
      detail: 'Uncaught TypeError: Cannot read properties of undefined (reading \'forEach\'), every 6 s, in track',
      sites: ['fn:station.power.track', 'fn:station.power.schedule'],
    },
    { tool: 'Network', title: 'The silence', detail: 'No /api/power/arrays at all, until Track now is pressed', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'start hands this.track to the scheduler without its object, so this is lost',
      sites: ['fn:station.power.start'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return document.querySelectorAll('#gridline .array').length === 2;
  },

  // The arrays have never tracked the Sun.
  symptomPresent() {
    const arrays = [...document.querySelectorAll<HTMLElement>('#gridline .array')];
    return arrays.length === 0 || arrays.some((array) => array.dataset.tracked !== 'yes');
  },

  hiddenTests: [
    {
      name: 'Scheduled tracking reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('arrays')).some((entry) => entry.data?.source === 'schedule')),
    },
    {
      name: 'Both arrays point at the Sun',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('arrays')).some((entry) => entry.data?.angles?.A === SUN && entry.data?.angles?.B === SUN)),
    },
    {
      name: 'The charge plan follows the tracking',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('plan')).some((entry) => entry.data?.source === 'schedule' && Math.abs(entry.data?.solarKw - 3.1) < 0.05),
        ),
    },
  ],

  hints: [
    { text: 'Quack. Track now works when Toll presses it. What’s different when the schedule calls it?' },
    { text: 'Quack. Read the red error in the Console, then click its link.', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. Uncaught TypeError: Cannot read properties of undefined (reading \'forEach\'), on the line this.arrays.forEach. ' +
        'So this.arrays is undefined: inside track, this isn’t station.power.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.track' },
    },
    {
      text: 'Quack. A method passed on its own, like this.track, is called without its object, so this is lost. Find where tracking gets scheduled.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.schedule' },
    },
    {
      text: 'Quack. station.power.start in power.js hands this.track to the scheduler by itself. Bind it to station.power, or wrap it in an arrow function.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.start' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:12:06', color: '#6FD3FF', text: 'Localhost, Mission Control. Array telemetry stopped twelve minutes ago. Are your wings asleep?' },
    { afterMs: 4800, who: 'ENG TOLL 14:12:31', color: '#9FB3D9', text: 'Pressing Track now works. Every time. The schedule does not.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:12:55', color: '#FF8A8A', text: 'THE LIGHTS ARE DIMMING. IS THAT A METAPHOR', shout: true },
  ],

  verify: {
    reference: {
      name: 'Hand the scheduler an arrow function that calls this.track()',
      actions: [{ edit: 'power.js', find: 'this.schedule(this.track);', replace: 'this.schedule(() => this.track());' }],
      expect: 'clean',
      sites: ['fn:station.power.start'],
    },
    clean: [
      {
        name: 'Bind track to station.power before scheduling it',
        actions: [{ edit: 'power.js', find: 'this.schedule(this.track);', replace: 'this.schedule(this.track.bind(this));' }],
        expect: 'clean',
        sites: ['fn:station.power.start'],
      },
    ],
    tempting: {
      name: 'Run the tracking by hand in the Console',
      actions: [{ console: 'station.power.track()' }],
      expect: 'mitigated',
      failed: ['Both arrays point at the Sun', 'Scheduled tracking reaches Earth', 'The charge plan follows the tracking'],
    },
    heavy: {
      name: 'Name station.power instead of this inside track',
      actions: [
        { edit: 'power.js', find: 'const sun = this.sun;', replace: 'const sun = station.power.sun;' },
        { edit: 'power.js', find: 'this.arrays.forEach((array) => {', replace: 'station.power.arrays.forEach((array) => {' },
        { edit: 'power.js', find: 'return this.report(source)', replace: 'return station.power.report(source)' },
      ],
      expect: 'fixed',
      sites: ['fn:station.power.track'],
      reasons: [/downstream/],
    },
  },
};
