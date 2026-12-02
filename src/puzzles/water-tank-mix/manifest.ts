// Incident #152: Water is locked: "tank fractions don't add up".
// Cause: station.water.calibrated(tanks) in reclaim.js sums the bladder's fractions
// and returns sum === 1. In binary floating point, 0.7 + 0.2 + 0.1 is
// 0.9999999999999999, so the check fails: the dispenser locks, and the daily water
// report tells Earth calibrated: false, which Earth's own tolerance check disputes.
// Reclaim already has station.water.near(a, b), within 1e-9, for the urine processor.
// Principal fix: return this.near(sum, 1) in calibrated. Math.abs(sum - 1) < 1e-9
// and sum.toFixed(6) === '1.000000' are also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Reclaim pours and reports once Earth's readings are in. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The dispenser's state: 'starting' until the queue is served, then 'ready' or 'locked'. */
const dispenserState = () => document.querySelector<HTMLElement>('#reclaim .dispenser')?.dataset.state ?? '';

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-tank-mix',
  scripts: ['config.js', 'reclaim.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    // Reclaim checks the calibration as the readings come in.
    { level: 'warn', text: /^reclaim › calibration failed: sum \d/ },
    // Earth disputes the water report with a 409.
    { level: 'warn', text: /^reclaim › water report rejected by Earth \(409\): / },
    // Reclaim also warns if Earth sends no readings, or turns a report or a cup down.
    { level: 'warn', text: /^reclaim › (no tank readings from Earth|water report rejected by Earth|dispenser rejected by Earth) \(\d+\)/ },
  ],

  seedStorage: {
    'water.cups': JSON.stringify({ coffee: 250, tea: 300 }),
    'water.prefs': JSON.stringify({ units: 'L' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.water.calibrated'],
  referenceFixSize: 6,
  reference: {
    headline: 'The Principal fix was one comparison',
    where: 'reclaim.js › station.water.calibrated',
    diff: [
      { kind: '-', text: '    return sum === 1;' },
      { kind: '+', text: '    return this.near(sum, 1);' },
    ],
    explanation:
      'Computers store decimals in binary, where 0.7 + 0.2 + 0.1 comes to 0.9999999999999999, a hair under 1. ' +
      'So sum === 1 was false: the dispenser locked, and the water report told Earth the tanks were off. ' +
      'Decimals need a tolerance, and station.water.near already compares within 1e-9 for the urine processor. ' +
      'Using it in calibrated fixes the dispenser and the report together, because both ask the same check.',
  },

  healed: 'The tanks add up again.',
  prTitle: 'fix(water): compare tank fractions within a tolerance',
  reviewOpener: 'Point seven plus point two plus point one is one again, near enough.',
  trail: [
    {
      tool: 'Elements',
      title: 'Symptom',
      detail: 'Calibration check failed: fractions sum to 0.9999999999999999, expected 1, and the dispenser is locked',
      sites: ['fn:station.water.canDispense'],
    },
    {
      tool: 'Network',
      title: 'Earth disagrees',
      detail: 'The water report says calibrated: false, and Earth answers 409: the tanks sum to 1 (within 1e-9)',
      sites: ['fn:station.water.report'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'calibrated compares the sum to 1 with ===, and station.water.near is right there',
      sites: ['fn:station.water.calibrated'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once the dispenser has served its queue, or locked.
  booted() {
    return ['locked', 'ready'].includes(dispenserState());
  },

  // The dispenser is locked.
  symptomPresent() {
    return dispenserState() !== 'ready';
  },

  hiddenTests: [
    {
      name: 'The dispenser pours Osei’s tea',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('dispense')).some((entry) => entry.id === 'T-2' && entry.data?.crew === 'OSEI')),
    },
    {
      name: 'The water report says calibrated',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('report')).some((entry) => entry.id === 'WR-1211' && entry.data?.calibrated === true)),
    },
    {
      name: 'A real calibration fault is still caught',
      async run(ctx) {
        const id = ctx.uid('WR');
        try {
          // The brine tank's sensor drops out: 0.7 and 0.2 make 0.9, which is no calibration at all.
          await station().water.report(id, [
            { id: 'A', label: 'Potable', fraction: 0.7 },
            { id: 'B', label: 'Grey water', fraction: 0.2 },
          ]);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('report')).some((entry) => entry.id === id && entry.data?.calibrated === false);
      },
    },
  ],

  hints: [
    { text: 'Quack. The fractions are 0.7, 0.2 and 0.1. Why would anything say they don’t add up?' },
    {
      text: 'Quack. Read the red banner on Reclaim, then the 409 from /api/water/report in Network.',
      show: { panel: 'network', request: '/api/water/report' },
    },
    {
      text:
        'Quack. Let’s read it. The banner says the fractions sum to 0.9999999999999999, expected 1. ' +
        'Earth answers 409: Calibration says false but the tanks sum to 1 (within 1e-9). ' +
        'Computers store decimals in binary, so 0.7 plus 0.2 plus 0.1 lands a hair under 1.',
      show: { panel: 'network', request: '/api/water/report' },
    },
    {
      text: 'Quack. So exact equality is the wrong test for decimals. Reclaim already has a helper that compares numbers within a tolerance.',
      show: { panel: 'sources', file: 'reclaim.js', fn: 'station.water.near' },
    },
    {
      text:
        'Quack. station.water.calibrated in reclaim.js compares the sum to 1 with three equals signs. ' +
        'Use station.water.near instead. The water report uses the same check.',
      show: { panel: 'sources', file: 'reclaim.js', fn: 'station.water.calibrated' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 09:14:05', color: '#6FD3FF', text: 'Localhost, Mission Control. Reclaim reports uncalibrated tanks. Our numbers say they add up.' },
    { afterMs: 4800, who: 'DR OSEI 09:14:22', color: '#7FE0D0', text: 'I would like my tea. The tanks are fine. The arithmetic is not.' },
    { afterMs: 10400, who: 'ENG TOLL 09:14:51', color: '#9FB3D9', text: 'Point seven plus point two plus point one. I did it on paper. It is one.' },
  ],

  verify: {
    reference: {
      name: 'Compare the sum with near',
      actions: [{ edit: 'reclaim.js', find: 'return sum === 1;', replace: 'return this.near(sum, 1);' }],
      expect: 'clean',
      sites: ['fn:station.water.calibrated'],
    },
    clean: [
      {
        name: 'Compare the sum within 1e-9 by hand',
        actions: [{ edit: 'reclaim.js', find: 'return sum === 1;', replace: 'return Math.abs(sum - 1) < 1e-9;' }],
        expect: 'clean',
        sites: ['fn:station.water.calibrated'],
      },
      {
        name: 'Compare the sum to six decimal places',
        actions: [{ edit: 'reclaim.js', find: 'return sum === 1;', replace: "return sum.toFixed(6) === '1.000000';" }],
        expect: 'clean',
        sites: ['fn:station.water.calibrated'],
      },
    ],
    tempting: {
      name: 'Let the dispenser skip the calibration check',
      actions: [
        {
          edit: 'reclaim.js',
          find: 'return this.calibrated(this.tanks) && !!potable && potable.fraction > 0;',
          replace: 'return !!potable && potable.fraction > 0;',
        },
      ],
      expect: 'mitigated',
      failed: ['The water report says calibrated'],
    },
    heavy: {
      name: 'Round the sum in the dispenser and the report',
      actions: [
        { edit: 'reclaim.js', find: 'return this.calibrated(this.tanks) &&', replace: 'return Math.round(this.sum(this.tanks) * 1000) / 1000 === 1 &&' },
        { edit: 'reclaim.js', find: 'calibrated: this.calibrated(tanks) }', replace: 'calibrated: Math.round(this.sum(tanks) * 1000) / 1000 === 1 }' },
      ],
      expect: 'fixed',
      sites: ['fn:station.water.canDispense', 'fn:station.water.report'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
