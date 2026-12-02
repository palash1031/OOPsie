// Incident #182: The O₂ gauge is stuck at 19.2%.
// Cause: station.atmo.apply(fresh) does
//   const next = Object.assign(this.state, fresh);
//   if (next !== this.state) { this.state = next; station.ui.render(next); this.notifyEarth(next); }
// Object.assign copies into its first argument and returns it, so next IS
// this.state and the check never fires. The fresh reading lands in the state
// (station.atmo.state.o2 is 20.9), but the dial stays on the last known 19.2,
// Earth's live view never hears, and the Commander keeps acknowledging 19.2 (409).
// Principal fix: Object.assign({}, this.state, fresh). A spread is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the sensors first, then updates Earth and acknowledges. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-frozen-gauge',
  scripts: ['config.js', 'atmo.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. If the dial says LOW and you feel fine, trust the dial. Then check the dial.' },
  clues: [{ level: 'warn', text: /^atmo › acknowledgement rejected by ground \(409\)/ }],

  seedStorage: {
    // What Atmo saw at 13:40, before its restart.
    'atmo.lastKnown': JSON.stringify({ o2: 19.2, co2: 0.61, at: '13:40' }),
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2Max: 0.5 }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.apply'],
  referenceFixSize: 3,
  reference: {
    headline: 'The Principal fix was three tokens',
    where: 'atmo.js › station.atmo.apply',
    diff: [
      { kind: '-', text: '    const next = Object.assign(this.state, fresh);' },
      { kind: '+', text: '    const next = Object.assign({}, this.state, fresh);' },
    ],
    explanation:
      'Object.assign copies into its first argument and returns that same object. apply passed this.state first, so each fresh reading landed in the state, ' +
      'and next was this.state itself: next !== this.state was never true. Nothing redrew the dial, and Earth’s live view never heard. ' +
      'Merging into a new object gives apply a new state, so the check fires, and the dial and Earth both catch up.',
  },

  healed: 'The gauges move again.',
  prTitle: 'fix(atmo): merge readings into a new object',
  reviewOpener: 'The gauge moves, and Earth hears every reading.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/atmo/ack acknowledges 19.2%, and Earth answers 409: O2 is 20.9%. GET /api/atmo/readings says 20.9, and there is no POST /api/atmo/state at all',
      sites: ['fn:station.atmo.poll', 'fn:station.atmo.acknowledge'],
    },
    { tool: 'Console', title: 'The state', detail: 'station.atmo.state.o2 is 20.9, the fresh reading, while the dial still shows 19.2', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'apply merges with Object.assign(this.state, fresh), which returns this.state itself, so next !== this.state is never true',
      sites: ['fn:station.atmo.apply'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once a fresh reading has arrived and Earth has answered the acknowledgement.
  booted() {
    return !!document.querySelector('#atmo .feed[data-at]:not([data-at=""])') && !!document.querySelector('#atmo .ack[data-ack="accepted"], #atmo .ack[data-ack="rejected"]');
  },

  // The dial shows an older reading than the newest one the sensor feed brought in.
  symptomPresent() {
    const dial = document.querySelector<HTMLElement>('#atmo .dial')?.dataset.at;
    const feed = document.querySelector<HTMLElement>('#atmo .feed')?.dataset.at;
    return !feed || dial !== feed;
  },

  hiddenTests: [
    {
      name: 'Earth hears the current O₂',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('state')).some((entry) => entry.data?.o2 === 20.9)),
    },
    {
      name: 'The Commander’s acknowledgement matches the reading',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('ack')).some((entry) => entry.data?.o2 === 20.9)),
    },
    {
      name: 'A new reading reaches Earth',
      async run(ctx) {
        const id = ctx.uid('reading');
        try {
          station().atmo.apply({ id, o2: 21.1 });
        } catch {
          // the ground station's log decides, not the client
        }
        return eventually(ctx, async () => (await ctx.ground('state')).some((entry) => entry.id === id && entry.data?.o2 === 21.1));
      },
    },
  ],

  hints: [
    { text: 'Quack. Fresh readings arrive every few seconds. Why doesn’t the gauge move?' },
    { text: 'Quack. Ask the Console: station.atmo.state.o2. Then compare it with the dial.', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. station.atmo.state.o2 is 20.9, the fresh value, but the dial still shows 19.2. ' +
        'So the new reading landed in the state, and nothing redrew the dial or told Earth. Network has no /api/atmo/state request at all.',
      show: { panel: 'console' },
    },
    {
      text: 'Quack. Find the function that merges a fresh reading and decides whether anything changed.',
      show: { panel: 'sources', file: 'atmo.js' },
    },
    {
      text:
        'Quack. station.atmo.apply in atmo.js calls Object.assign(this.state, fresh), which changes this.state in place and returns that same object, ' +
        'so next !== this.state is never true. Merge into a new object.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.apply' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:06:20', color: '#6FD3FF', text: 'Localhost, Mission Control. We read 20.9 percent O2. You are acknowledging 19.2. Please refresh your eyes.' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:06:47', color: '#FF8A8A', text: 'THE GAUGE SAYS LOW. I FEEL FINE. SHOULD I NOT FEEL FINE', shout: true },
    { afterMs: 10400, who: 'ENG TOLL 14:07:12', color: '#9FB3D9', text: 'The readings are coming in. I can see them in Network. The gauge just does not move.' },
  ],

  verify: {
    reference: {
      name: 'Merge the fresh reading into a new object',
      actions: [{ edit: 'atmo.js', find: 'Object.assign(this.state, fresh)', replace: 'Object.assign({}, this.state, fresh)' }],
      expect: 'clean',
      sites: ['fn:station.atmo.apply'],
    },
    clean: [
      {
        name: 'Spread the state and the fresh reading into a new object',
        actions: [{ edit: 'atmo.js', find: 'Object.assign(this.state, fresh)', replace: '{ ...this.state, ...fresh }' }],
        expect: 'clean',
        sites: ['fn:station.atmo.apply'],
      },
    ],
    tempting: {
      name: 'Redraw the dial from the Console',
      actions: [{ console: 'station.ui.render(station.atmo.state)' }],
      expect: 'mitigated',
      failed: ['Earth hears the current O₂', 'The Commander’s acknowledgement matches the reading', 'A new reading reaches Earth'],
    },
    heavy: {
      name: 'Drop the change check, and redraw and tell Earth on every poll',
      actions: [
        {
          edit: 'atmo.js',
          find: '    if (next !== this.state) {\n      this.state = next;\n      station.ui.render(next);\n      this.notifyEarth(next);\n    }',
          replace: '    this.state = next;\n    station.ui.render(next);\n    this.notifyEarth(next);',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.atmo.apply'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
