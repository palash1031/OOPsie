// Incident #166: The worst-cabin alarm points at the wrong cabin.
// Cause: station.atmo.worst(readings) takes readings.map((r) => r.ppm).sort().pop().
// A bare sort() compares items as text, so "1200" < "4800" < "950", and pop()
// takes 950: cabin 1. The alarm reports cabin 1 to Earth (409), and the fan
// boost, which asks worst() too, boosts cabin 1 while Kip's cabin is at 4800 ppm.
// Principal fix: .sort((a, b) => a - b) in worst. Math.max is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the sensors first, then raises the alarm and boosts the fans. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-worst-cabin',
  scripts: ['config.js', 'atmo.js', 'vent.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. Season’s greetings. No candles in the cabins, Kip.' },
  clues: [
    { level: 'warn', text: /^atmo › worst-cabin report rejected by ground \(409\)/ },
    { level: 'warn', text: /^atmo › fan boost rejected by ground \(409\)/ },
  ],

  seedStorage: {
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2MaxPpm: 2500 }),
    'atmo.cabins': JSON.stringify({ 3: 'Kip' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.worst'],
  referenceFixSize: 9,
  reference: {
    headline: 'The Principal fix was nine tokens',
    where: 'atmo.js › station.atmo.worst',
    diff: [
      { kind: '-', text: '    const ppm = readings.map((r) => r.ppm).sort().pop();' },
      { kind: '+', text: '    const ppm = readings.map((r) => r.ppm).sort((a, b) => a - b).pop();' },
    ],
    explanation:
      'A bare sort() turns every item into text and sorts it like words in a dictionary, so 1200 comes before 4800, which comes before 950. ' +
      'pop() took the last one, 950, so the alarm and the fans both went to cabin 1 while Kip baked in cabin 3. ' +
      'A comparator that subtracts sorts the readings as numbers, and fixing it in worst fixes both.',
  },

  healed: 'Atmo flags the right cabin.',
  prTitle: 'fix(atmo): sort readings as numbers',
  reviewOpener: 'Cabin 3’s fans are on, and Kip’s cookies are safe.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/atmo/worst reports cabin 1 at 950 ppm, and Earth answers 409: the worst cabin is cabin 3 at 4800 ppm',
      sites: ['fn:station.atmo.report', 'fn:station.vent.boost', 'fn:station.atmo.load', 'fn:station.ui.renderHTML'],
    },
    { tool: 'Console', title: 'The experiment', detail: '[950, 1200, 4800].sort() gives [1200, 4800, 950]: a bare sort compares as text', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'worst sorts the readings with a bare sort() and takes the last one',
      sites: ['fn:station.atmo.worst'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the alarm, so the card shows the cabin Atmo picked.
  booted() {
    return !!document.querySelector('#atmo .alarm[data-status="acknowledged"], #atmo .alarm[data-status="rejected"]');
  },

  // The alarm names a cabin other than the one with the highest reading on the board.
  symptomPresent() {
    const cabins = [...document.querySelectorAll<HTMLElement>('#atmo .cabin')];
    const alarm = document.querySelector<HTMLElement>('#atmo .alarm')?.dataset.cabin;
    if (!cabins.length || !alarm) return true;
    const highest = cabins.reduce((a, b) => (Number(b.dataset.ppm) > Number(a.dataset.ppm) ? b : a));
    return alarm !== highest.dataset.cabin;
  },

  hiddenTests: [
    {
      name: 'Earth hears cabin 3 is the worst',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('worst')).some((entry) => entry.data?.cabin === 3)),
    },
    {
      name: 'Fans boost in cabin 3',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('fans')).some((entry) => entry.data?.cabin === 3)),
    },
    {
      name: 'A new set ranks right',
      async run(ctx) {
        const id = ctx.uid('worst');
        try {
          // A fresh sweep from Earth: cabins 5, 6 and 7 at 700, 10000 and 999 ppm.
          const sweep = await station().atmo.load('/api/atmo/cabins?probe=' + encodeURIComponent(id));
          await station().atmo.report(id, sweep.cabins);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('worst')).some((entry) => entry.id === id && entry.data?.cabin === 6);
      },
    },
  ],

  hints: [
    { text: 'Quack. Cabin 3 reads 4800 ppm. Why does Atmo think cabin 1 is the worst?' },
    {
      text: 'Quack. Open the failing /api/atmo/worst request and read Earth’s answer.',
      show: { panel: 'network', request: '/api/atmo/worst' },
    },
    {
      text:
        'Quack. Let’s read it. Atmo reports cabin 1 at 950 ppm, and Earth answers 409: Worst cabin is cabin 3 at 4800 ppm, not cabin 1 at 950. ' +
        'So whatever picks the highest reading picked 950 over 4800.',
      show: { panel: 'network', request: '/api/atmo/worst' },
    },
    {
      text: 'Quack. Ask the Console: [950, 1200, 4800].sort(). Look at the order you get back.',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. station.atmo.worst in atmo.js sorts with a bare sort(), which compares numbers as text, so 950 lands last. ' +
        'Give sort a comparator that subtracts. The fan boost uses the same pick.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.worst' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:31:10', color: '#6FD3FF', text: 'Localhost, Mission Control. Merry Christmas. Cabin 3 is at forty-eight hundred ppm and you are boosting cabin 1.' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:31:38', color: '#FF8A8A', text: 'WHO IS IN CABIN 3 AND WHY ARE THEY EXHALING SO MUCH', shout: true },
    { afterMs: 10400, who: 'kip 14:32:01', color: '#C3B1FF', text: 'cabin 3 is me. im baking. its christmas' },
  ],

  verify: {
    reference: {
      name: 'Sort the readings as numbers in worst',
      actions: [{ edit: 'atmo.js', find: '.sort()', replace: '.sort((a, b) => a - b)' }],
      expect: 'clean',
      sites: ['fn:station.atmo.worst'],
    },
    clean: [
      {
        name: 'Take the highest reading with Math.max',
        actions: [
          {
            edit: 'atmo.js',
            find: 'const ppm = readings.map((r) => r.ppm).sort().pop();',
            replace: 'const ppm = Math.max(...readings.map((r) => r.ppm));',
          },
        ],
        expect: 'clean',
        sites: ['fn:station.atmo.worst'],
      },
    ],
    tempting: {
      name: 'Pick the alarm’s cabin with Math.max in report',
      actions: [
        {
          edit: 'atmo.js',
          find: 'const worst = this.worst(readings);',
          replace: 'const top = Math.max(...readings.map((r) => r.ppm));\n    const worst = readings.find((r) => r.ppm === top);',
        },
      ],
      expect: 'mitigated',
      failed: ['Fans boost in cabin 3'],
    },
    heavy: {
      name: 'Sort the cabins as Atmo loads them, and take the first in both consumers',
      actions: [
        {
          edit: 'atmo.js',
          find: 'cabins: sweep.cabins.map((c) => ({ cabin: c.cabin, ppm: c.ppm })),',
          replace: 'cabins: sweep.cabins.map((c) => ({ cabin: c.cabin, ppm: c.ppm })).sort((a, b) => b.ppm - a.ppm),',
        },
        { edit: 'atmo.js', find: 'const worst = this.worst(readings);', replace: 'const worst = readings[0];' },
        { edit: 'vent.js', find: 'const worst = station.atmo.worst(station.atmo.readings.cabins);', replace: 'const worst = station.atmo.readings.cabins[0];' },
      ],
      expect: 'fixed',
      sites: ['fn:station.atmo.load', 'fn:station.atmo.report', 'fn:station.vent.boost'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
