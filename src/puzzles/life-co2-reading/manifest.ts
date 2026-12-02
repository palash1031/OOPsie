// Incident #158: The CO₂ reading says NaN%.
// Cause: cabin 3's sensor is offline for calibration and sends '--', and
// Number('--') is NaN. station.atmo.average(values) means to skip it with
// `if (value === NaN) continue;`, which is never true: NaN isn't equal to
// anything, itself included. So the sum is NaN, and so is everything built on
// the average: the screen (NaN%), the scrubber rate and the telemetry, where
// JSON.stringify writes NaN as null and Earth answers 422.
// Principal fix: isNaN(value) in average. Number.isNaN and value !== value are also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the sensors first, then sets the scrubbers and sends the telemetry. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const near = (value: unknown, target: number) => typeof value === 'number' && Math.abs(value - target) < 0.001;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-co2-reading',
  scripts: ['config.js', 'atmo.js', 'scrubber.js', 'telemetry.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. Please exhale responsibly.' },
  clues: [
    { level: 'warn', text: /^atmo › scrubber rate rejected by ground \(422\)/ },
    { level: 'warn', text: /^atmo › telemetry rejected by ground \(422\)/ },
  ],

  seedStorage: {
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2Max: 0.5 }),
    'atmo.cabins': JSON.stringify({ 3: "Kip's cabin" }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.average'],
  referenceFixSize: 3,
  reference: {
    headline: 'The Principal fix was three tokens',
    where: 'atmo.js › station.atmo.average',
    diff: [
      { kind: '-', text: '      if (value === NaN) continue;' },
      { kind: '+', text: '      if (isNaN(value)) continue;' },
    ],
    explanation:
      'Cabin 3’s sensor is offline for calibration and sends --, and Number(\'--\') is NaN. ' +
      'average meant to skip readings like that, but value === NaN is never true: NaN isn’t equal to anything, not even itself. ' +
      'So NaN went into the sum, and the screen, the scrubber rate and the telemetry all got NaN, which JSON writes as null. ' +
      'isNaN(value) is the check that works, and fixing it in average fixes all three.',
  },

  healed: 'CO₂ reads a real number again.',
  prTitle: 'fix(atmo): skip offline sensors with isNaN',
  reviewOpener: 'CO₂ is a number again, and Earth believes you’re breathing.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The cabin average reads NaN%, and the status CO₂ UNKNOWN', sites: ['fn:station.ui.renderHTML'] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'POST /api/telemetry sends "co2": null, and Earth answers 422: co2 must be a number',
      sites: ['fn:station.telemetry.send', 'fn:station.scrubber.rateFor', 'fn:station.scrubber.adjust', 'fn:station.atmo.load', 'fn:station.atmo.co2Values'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'average checks value === NaN, which is never true, so cabin 3’s -- lands in the sum',
      sites: ['fn:station.atmo.average'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once the sensors are in and every cabin is drawn, with the average under them.
  booted() {
    return !!document.querySelector('#atmo .cabin');
  },

  symptomPresent() {
    const average = document.querySelector('#atmo .co2-avg')?.textContent ?? '';
    return !/^\d+(\.\d+)?%$/.test(average);
  },

  hiddenTests: [
    {
      name: 'Telemetry reports a real CO₂ average',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('telemetry')).some((entry) => near(entry.data?.co2, 0.405))),
    },
    {
      name: 'The scrubbers get a real rate',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('scrubber')).some((entry) => Number.isFinite(entry.data?.rate))),
    },
    {
      name: 'A fresh set with a dead sensor still averages',
      async run(ctx) {
        const id = ctx.uid('tm');
        try {
          // A fresh sweep from Earth: 0.5, '--' and 0.3, the middle sensor offline.
          const sweep = await station().atmo.load('/api/atmo/sensors?probe=' + encodeURIComponent(id));
          await station().telemetry.send(id, station().atmo.co2Values(sweep));
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('telemetry')).some((entry) => entry.id === id && near(entry.data?.co2, 0.4));
      },
    },
  ],

  hints: [
    { text: 'Quack. Two cabins have numbers. What happens to the average when the third doesn’t?' },
    {
      text: 'Quack. Open the failing /api/telemetry request and look at its Payload.',
      show: { panel: 'network', request: '/api/telemetry' },
    },
    {
      text:
        'Quack. Let’s read it. The payload says "co2": null, and Earth answers 422: co2 must be a number. ' +
        'JSON has no way to write NaN, so JSON.stringify turns it into null. The screen shows the same NaN as NaN%.',
      show: { panel: 'network', request: '/api/telemetry' },
    },
    {
      text: 'Quack. Cabin 3 sends -- while its sensor is offline, and Number(\'--\') is NaN. Atmo means to skip readings like that. Find the check.',
      show: { panel: 'sources', file: 'atmo.js' },
    },
    {
      text:
        'Quack. station.atmo.average in atmo.js checks value === NaN, which is never true, because NaN isn’t equal to anything, not even itself. ' +
        'Use isNaN. The scrubbers use the same average.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.average' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:22:09', color: '#6FD3FF', text: 'Localhost, Mission Control. Your telemetry says CO2 is null. Please confirm you are breathing.' },
    { afterMs: 4800, who: 'ENG TOLL 14:22:37', color: '#9FB3D9', text: 'Cabin 3’s sensor is offline for calibration. The code skips offline sensors. Supposedly.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:23:02', color: '#FF8A8A', text: 'WHAT IS A NAN AND WHY IS IT IN MY AIR', shout: true },
  ],

  verify: {
    reference: {
      name: 'Skip NaN with isNaN in average',
      actions: [{ edit: 'atmo.js', find: 'if (value === NaN) continue;', replace: 'if (isNaN(value)) continue;' }],
      expect: 'clean',
      sites: ['fn:station.atmo.average'],
    },
    clean: [
      {
        name: 'Skip NaN with Number.isNaN',
        actions: [{ edit: 'atmo.js', find: 'if (value === NaN) continue;', replace: 'if (Number.isNaN(value)) continue;' }],
        expect: 'clean',
        sites: ['fn:station.atmo.average'],
      },
      {
        name: 'Skip a value that isn’t equal to itself',
        actions: [{ edit: 'atmo.js', find: 'if (value === NaN) continue;', replace: 'if (value !== value) continue;' }],
        expect: 'clean',
        sites: ['fn:station.atmo.average'],
      },
    ],
    tempting: {
      name: 'Filter out -- where the screen averages',
      actions: [
        {
          edit: 'ui.js',
          find: 'const avg = air ? atmo.average(atmo.co2Values()) : null;',
          replace: "const avg = air ? atmo.average(atmo.co2Values().filter((value) => value !== '--')) : null;",
        },
      ],
      expect: 'mitigated',
      failed: ['Telemetry reports a real CO₂ average', 'The scrubbers get a real rate', 'A fresh set with a dead sensor still averages'],
    },
    heavy: {
      name: 'Drop offline sensors as Atmo loads them',
      actions: [
        {
          edit: 'atmo.js',
          find: 'cabins: sweep.cabins.map((c) =>',
          replace: "cabins: sweep.cabins.filter((c) => c.status !== 'offline').map((c) =>",
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.atmo.load'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
