// Incident #174: The leak check crashes once every hatch is sealed.
// Cause: station.atmo.leakRate(hatches) sums the open hatches' pressure drops with
// .reduce((a, b) => a + b), with no starting value. With all six hatches sealed,
// the list of open hatches is empty, and reduce on an empty array with no initial
// value throws a TypeError. The leak check and the hourly pressure report both
// call leakRate, so neither reaches Earth.
// Principal fix: .reduce((a, b) => a + b, 0) in leakRate.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the sensors first, then checks for leaks and sends the report. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-leak-check',
  scripts: ['config.js', 'atmo.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. Hatches sealed: 6 of 6. Toll has framed the printout.' },
  clues: [{ level: 'error', text: /Reduce of empty array with no initial value/ }],

  seedStorage: {
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2Max: 0.5 }),
    'atmo.hatchNames': JSON.stringify({ H3: 'Galley' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.leakRate'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'atmo.js › station.atmo.leakRate',
    diff: [
      { kind: '-', text: '    return hatches.filter((h) => h.open).map((h) => h.drop).reduce((a, b) => a + b);' },
      { kind: '+', text: '    return hatches.filter((h) => h.open).map((h) => h.drop).reduce((a, b) => a + b, 0);' },
    ],
    explanation:
      'leakRate adds up the open hatches’ pressure drops with reduce. Without a starting value, reduce starts from the first item, ' +
      'and with every hatch sealed there isn’t one, so it throws: Reduce of empty array with no initial value. ' +
      'Starting from 0 makes an empty list add up to 0, which is the right answer: nothing open, nothing leaking. ' +
      'The leak check and the hourly pressure report both ask leakRate, so both come back.',
  },

  healed: 'The leak check runs again.',
  prTitle: 'fix(atmo): start the leak sum at zero',
  reviewOpener: 'Zero leaks, reported as zero. Toll is quietly proud of his hatches.',
  trail: [
    {
      tool: 'Console',
      title: 'First clue',
      detail: 'Uncaught (in promise) TypeError: Reduce of empty array with no initial value, linking to leakRate in atmo.js',
      sites: ['fn:station.atmo.leakCheck', 'fn:station.atmo.pressureReport', 'fn:station.atmo.start'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'leakRate sums the open hatches with reduce and no starting value, and with every hatch sealed there are none',
      sites: ['fn:station.atmo.leakRate'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once the hatches are in and drawn. The leak check runs, and fails, right after.
  booted() {
    return document.querySelectorAll('#atmo .hatch').length > 0;
  },

  symptomPresent() {
    const rate = document.querySelector('#atmo .leak-rate')?.textContent ?? '';
    return !/^\d/.test(rate);
  },

  hiddenTests: [
    {
      name: 'The leak check reports zero',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('leak')).some((entry) => entry.data?.rate === 0)),
    },
    {
      name: 'The pressure report reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('pressure')).some((entry) => entry.data?.leakRate === 0)),
    },
    {
      name: 'One open hatch still counts',
      async run(ctx) {
        const id = ctx.uid('leak');
        try {
          await station().atmo.leakCheck(id, [{ id: 'H4', open: true, drop: 0.2 }]);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('leak')).some((entry) => entry.id === id && Math.abs(entry.data?.rate - 0.2) < 1e-9);
      },
    },
  ],

  hints: [
    { text: 'Quack. The leak check worked until the last hatch was sealed. What changes when nothing is open?' },
    { text: 'Quack. Read the red error in the Console and click its link.', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. Uncaught (in promise) TypeError: Reduce of empty array with no initial value. ' +
        'With every hatch sealed, the list of open hatches is empty, and reduce has nothing to start from.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.leakRate' },
    },
    {
      text:
        'Quack. reduce takes a second argument: the value to start from. Given one, an empty list just returns it. ' +
        'Find the other place that asks for the leak rate.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.pressureReport' },
    },
    {
      text: 'Quack. station.atmo.leakRate in atmo.js calls reduce with no starting value. Start from 0. The hourly pressure report uses it too.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.leakRate' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 15:05:14', color: '#6FD3FF', text: 'Localhost, Mission Control. We have not had a leak check since you sealed the last hatch. That seems backwards.' },
    { afterMs: 4800, who: 'ENG TOLL 15:05:41', color: '#9FB3D9', text: 'All six hatches sealed for the first time this year. Then the leak check stopped.' },
    { afterMs: 10400, who: 'CMDR RUIZ 15:06:03', color: '#FF8A8A', text: 'IS IT LEAKING OR NOT. YES OR NO', shout: true },
  ],

  verify: {
    reference: {
      name: 'Start the leak sum at 0',
      actions: [{ edit: 'atmo.js', find: '.reduce((a, b) => a + b)', replace: '.reduce((a, b) => a + b, 0)' }],
      expect: 'clean',
      sites: ['fn:station.atmo.leakRate'],
    },
    tempting: {
      name: 'Catch the error where the leak check reads the rate',
      actions: [
        {
          edit: 'atmo.js',
          find: '    const rate = this.leakRate(hatches);',
          replace: '    let rate = 0;\n    try {\n      rate = this.leakRate(hatches);\n    } catch (error) {}',
        },
      ],
      expect: 'mitigated',
      failed: ['The pressure report reaches Earth'],
    },
    heavy: {
      name: 'Guard both callers against no open hatches',
      actions: [
        { edit: 'atmo.js', find: '    const rate = this.leakRate(hatches);', replace: '    const rate = hatches.some((h) => h.open) ? this.leakRate(hatches) : 0;' },
        {
          edit: 'atmo.js',
          find: 'const report = { id, pressureKpa, leakRate: this.leakRate(hatches) };',
          replace: 'const report = { id, pressureKpa, leakRate: hatches.some((h) => h.open) ? this.leakRate(hatches) : 0 };',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.atmo.leakCheck', 'fn:station.atmo.pressureReport'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
