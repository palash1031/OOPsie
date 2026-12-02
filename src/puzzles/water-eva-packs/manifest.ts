// Incident #184: Toll's EVA water pack fills with 0 ml.
// Cause: Earth's EVA plan sends { crew: 'TOLL', ml: null }, where null means the
// standard fill, and the fountain's quick fill passes null the same way. Both call
// station.water.fill(crew, ml = STANDARD_FILL), but a default parameter only
// applies to undefined: ml stays null, and Math.min(null, MAX_FILL) is 0. Earth
// turns down both fills with a 422.
// Principal fix: Math.min(ml ?? STANDARD_FILL, MAX_FILL) in fill (2 tokens). The
// fallback is a named constant, so the grader doesn't count it as hiding errors.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the pack and the fountain fill as Reclaim boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Toll's pack on the EVA panel: 'filling', then 'filled' or 'rejected'. */
const tollsPack = () => document.querySelector<HTMLElement>('#reclaim .packs li[data-crew="TOLL"]')?.dataset.status ?? '';

/** Whether Earth logged a fill for this crew member (or the fountain) of this many ml. */
const filled = async (ctx: TestContext, crew: string, ml: number) =>
  (await ctx.ground('fill')).some((entry) => entry.data?.crew === crew && entry.data?.ml === ml);

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-eva-packs',
  scripts: ['config.js', 'reclaim.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    // Earth turns down Toll's pack and the fountain's bottle: a 422 each.
    { level: 'warn', text: /^reclaim › fill for \w+ rejected by Earth \(422\): / },
    // Reclaim also warns if Earth sends no EVA plan.
    { level: 'warn', text: /^reclaim › no EVA plan from Earth \(\d+\)/ },
  ],

  seedStorage: {
    'water.prefs': JSON.stringify({ units: 'L' }),
    'water.cups': JSON.stringify({ coffee: 250, tea: 300 }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.water.fill'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'reclaim.js › station.water.fill',
    diff: [
      { kind: '-', text: '    const amount = Math.min(ml, MAX_FILL);' },
      { kind: '+', text: '    const amount = Math.min(ml ?? STANDARD_FILL, MAX_FILL);' },
    ],
    explanation:
      'Earth’s EVA plan sends ml: null to mean the standard fill, and the fountain’s quick fill asks the same way. ' +
      'But a default parameter like ml = STANDARD_FILL only kicks in when the argument is undefined, so null got through, and Math.min(null, 750) is 0. ' +
      'ml ?? STANDARD_FILL treats null and undefined alike, right where fill works out the amount, so Toll’s pack and the fountain both get 500 ml and an explicit amount is kept. ' +
      'Patching each caller instead leaves the next one that passes null filling nothing.',
  },

  healed: 'EVA packs fill properly.',
  prTitle: 'fix(water): treat null as the standard fill',
  reviewOpener: 'Toll has 500 ml on his spacewalk, and Osei approves.',
  trail: [
    { tool: 'Network', title: 'First clue', detail: 'The fill request sends "ml": 0, and Earth answers 422: fill volume must be more than 0 ml', sites: [] },
    {
      tool: 'Network',
      title: 'The plan',
      detail: 'Earth’s EVA plan gives Toll’s pack "ml": null, which means the standard fill',
      sites: ['fn:station.water.loadEvaPlan', 'fn:station.water.quickFill'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'fill’s default, ml = STANDARD_FILL, only applies to undefined, so null reaches Math.min and comes out 0',
      sites: ['fn:station.water.fill'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered Toll's fill.
  booted() {
    return ['filled', 'rejected'].includes(tollsPack());
  },

  // Toll's pack didn't fill.
  symptomPresent() {
    return tollsPack() !== 'filled';
  },

  hiddenTests: [
    {
      name: 'Toll’s EVA pack fills to 500 ml',
      run: (ctx) => eventually(ctx, () => filled(ctx, 'TOLL', 500)),
    },
    {
      name: 'Quick fill pours a standard 500 ml',
      run: (ctx) => eventually(ctx, () => filled(ctx, 'FOUNTAIN', 500)),
    },
    {
      name: 'An explicit amount is kept',
      async run(ctx) {
        const id = ctx.uid('FILL');
        try {
          // Kip asks for 250 ml, exactly.
          await station().water.fill('KIP', 250, id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('fill')).some((entry) => entry.id === id && entry.data?.ml === 250);
      },
    },
  ],

  hints: [
    { text: 'Quack. The fill function has a standard amount built in. Why didn’t Toll get it?' },
    {
      text: 'Quack. Open /api/water/eva-plan in Network and look at Toll’s pack in its Response.',
      show: { panel: 'network', request: '/api/water/eva-plan' },
    },
    {
      text:
        'Quack. Let’s read it. Toll’s pack has ml: null, which in Earth’s plan means the standard fill. ' +
        'The fill request then says ml: 0, and Earth answers 422: fill volume must be more than 0 ml.',
      show: { panel: 'network', request: '/api/water/fill' },
    },
    {
      text:
        'Quack. A default parameter like ml = STANDARD_FILL only kicks in when the argument is undefined. ' +
        'null is a real value, so it slips past the default.',
      show: { panel: 'sources', file: 'reclaim.js' },
    },
    {
      text:
        'Quack. station.water.fill in reclaim.js trusts its default to catch null. Use ml ?? STANDARD_FILL where it caps the amount. ' +
        'The fountain’s quick fill passes null too.',
      show: { panel: 'sources', file: 'reclaim.js', fn: 'station.water.fill' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 10:00:31', color: '#6FD3FF', text: 'Localhost, Mission Control. Toll’s suit reports an empty water pack. EVA in twenty minutes.' },
    { afterMs: 4800, who: 'ENG TOLL 10:00:58', color: '#9FB3D9', text: 'I would like water on my spacewalk. Standard amount. Nothing fancy.' },
    { afterMs: 10400, who: 'DR OSEI 10:01:26', color: '#7FE0D0', text: 'Zero millilitres is not a standard amount. I checked.' },
  ],

  verify: {
    reference: {
      name: 'Fall back to the standard fill for null',
      actions: [{ edit: 'reclaim.js', find: 'Math.min(ml, MAX_FILL)', replace: 'Math.min(ml ?? STANDARD_FILL, MAX_FILL)' }],
      expect: 'clean',
      sites: ['fn:station.water.fill'],
    },
    tempting: {
      name: 'Default Toll’s pack to 500 where the EVA plan loads',
      actions: [{ edit: 'reclaim.js', find: 'this.fill(pack.crew, pack.ml,', replace: 'this.fill(pack.crew, pack.ml || 500,' }],
      expect: 'mitigated',
      failed: ['Quick fill pours a standard 500 ml'],
    },
    heavy: {
      name: 'Pass undefined instead of null from both callers',
      actions: [
        { edit: 'reclaim.js', find: 'this.fill(pack.crew, pack.ml,', replace: 'this.fill(pack.crew, pack.ml ?? undefined,' },
        { edit: 'reclaim.js', find: "this.fill('FOUNTAIN', null, id)", replace: "this.fill('FOUNTAIN', undefined, id)" },
      ],
      expect: 'fixed',
      sites: ['fn:station.water.loadEvaPlan', 'fn:station.water.quickFill'],
      reasons: [/downstream/],
    },
  },
};
