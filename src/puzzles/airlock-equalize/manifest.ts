// Incident #178: The hatch says the pressure isn't equalized. It is.
// Cause: in dock.js, station.dock = { pressure: 0, …, equalized: () => this.pressure >= 101, … }.
// An arrow function has no this of its own: it borrows the one from where it was
// written, the top of the script, where this is window. window.pressure is
// undefined, so equalized() is false at any pressure. The interlock keeps the
// outer hatch locked, and EVA prep tells Earth the airlock isn't equalized.
// Principal fix: make equalized a method. A function expression, or reading
// station.dock.pressure in the arrow, is also Clean.
// The grader counts a method's name as part of the method, but a property's name
// as code outside it, so turning the arrow into a method also changes dock.js's
// top-level code by two tokens (equalized:). file:dock.js is a fix site for that.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the hatch and the EVA prep go out as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-equalize',
  scripts: ['config.js', 'dock.js', 'eva.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. The interlock is not a suggestion.' },
  clues: [
    { level: 'warn', text: /^dockmaster › interlock: pressure not equalized \(\d+(\.\d+)? kPa\)$/ },
    { level: 'warn', text: /^dockmaster › EVA prep refused \(409\): / },
    { level: 'warn', text: /^dockmaster › (hatch controller refused \(\d{3}\)|pressure reading unavailable \(\d{3}\))/ },
  ],

  seedStorage: {
    'airlock.suits': JSON.stringify([{ id: 'EMU-2', owner: 'TOLL' }]),
    'dock.prefs': JSON.stringify({ pressureUnit: 'kPa', chime: true }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.dock.equalized', 'file:dock.js'],
  referenceFixSize: 7,
  reference: {
    headline: 'The Principal fix made equalized a method',
    where: 'dock.js › station.dock.equalized',
    diff: [
      { kind: '-', text: '  equalized: () => this.pressure >= 101,' },
      { kind: '+', text: '  equalized() { return this.pressure >= 101; },' },
    ],
    explanation:
      'An arrow function has no this of its own. It uses the this of the place it was written, and equalized was written at the top of dock.js, where this is window. ' +
      'So this.pressure was window.pressure, which doesn’t exist, and the interlock said no at any pressure. ' +
      'A method gets the object it’s called on as this, so it reads station.dock.pressure, and the hatch and the EVA prep both get the real answer. ' +
      'Comparing the pressure in each of them instead would leave the broken test in place for the next caller.',
  },

  healed: 'The hatch opens on equalized pressure.',
  prTitle: 'fix(dock): make equalized a method',
  reviewOpener: 'The interlock reads the real gauge, and Toll is outside, as planned.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'dockmaster › interlock: pressure not equalized (101.3 kPa), at 101.3 kPa', sites: ['fn:station.dock.openHatch'] },
    {
      tool: 'Network',
      title: 'Earth disagrees',
      detail: 'POST /api/airlock/eva-prep says "equalized": false, and Earth answers 409: Pressure 101.3 kPa is equalized; prep refused for no reason',
      sites: ['fn:station.eva.prep'],
    },
    { tool: 'Console', title: 'Ask the station', detail: 'station.dock.pressure is 101.3, but station.dock.equalized() is false', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'equalized is an arrow function, so its this is window, not station.dock',
      sites: ['fn:station.dock.equalized', 'file:dock.js'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once the interlock has decided about the outer hatch.
  booted() {
    const state = document.querySelector<HTMLElement>('#dockmaster .interlock')?.dataset.state;
    return state === 'open' || state === 'locked';
  },

  symptomPresent() {
    return document.querySelector<HTMLElement>('#dockmaster .interlock')?.dataset.state !== 'open';
  },

  hiddenTests: [
    {
      name: 'The hatch opens for Toll’s EVA',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('hatch')).some((entry) => entry.data?.action === 'open')),
    },
    {
      name: 'EVA prep is approved',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('eva-prep')).some((entry) => entry.data?.equalized === true)),
    },
    {
      name: 'Low pressure still holds the hatch',
      async run(ctx) {
        const dock = station().dock;
        const was = dock.pressure;
        const id = ctx.uid('EVA');
        dock.pressure = 80;
        try {
          await station().eva.prep(id);
        } catch {
          // the ground station's log decides, not the client
        } finally {
          dock.pressure = was;
        }
        return (await ctx.ground('eva-prep')).some((entry) => entry.id === id && entry.data?.equalized === false);
      },
    },
  ],

  hints: [
    { text: 'Quack. The gauge shows 101.3 kPa. Why does the interlock disagree?' },
    { text: 'Quack. Ask the Console two things: station.dock.pressure, then station.dock.equalized().', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. station.dock.pressure is 101.3, and station.dock.equalized() is false. ' +
        'So equalized isn’t reading that pressure. Its this.pressure is something else.',
      show: { panel: 'console' },
    },
    {
      text: 'Quack. An arrow function has no this of its own. It borrows this from where it was written, here the top of the file, where this is window.',
      show: { panel: 'sources', file: 'dock.js' },
    },
    {
      text: 'Quack. station.dock.equalized in dock.js is an arrow function, so this.pressure is window.pressure, which is undefined. Make it a normal method.',
      show: { panel: 'sources', file: 'dock.js', fn: 'station.dock.equalized' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 11:20:04', color: '#6FD3FF', text: 'Localhost, Mission Control. Your airlock reads 101.3 kPa. That is equalized. Why is the hatch interlocked?' },
    { afterMs: 4800, who: 'ENG TOLL 11:20:33', color: '#9FB3D9', text: 'Gauge says 101.3. Interlock says no. I am considering the window.' },
    { afterMs: 10400, who: 'kip 11:20:58', color: '#C3B1FF', text: 'i made equalized a one-liner. arrow functions are cleaner' },
  ],

  verify: {
    reference: {
      name: 'Make equalized a method',
      actions: [{ edit: 'dock.js', find: 'equalized: () => this.pressure >= 101,', replace: 'equalized() { return this.pressure >= 101; },' }],
      expect: 'clean',
      sites: ['file:dock.js', 'fn:station.dock.equalized'],
    },
    clean: [
      {
        name: 'Make equalized a function expression',
        actions: [{ edit: 'dock.js', find: 'equalized: () => this.pressure >= 101,', replace: 'equalized: function () { return this.pressure >= 101; },' }],
        expect: 'clean',
        sites: ['fn:station.dock.equalized'],
      },
      {
        name: 'Read station.dock.pressure in the arrow',
        actions: [{ edit: 'dock.js', find: 'equalized: () => this.pressure >= 101,', replace: 'equalized: () => station.dock.pressure >= 101,' }],
        expect: 'clean',
        sites: ['fn:station.dock.equalized'],
      },
    ],
    tempting: {
      name: 'Compare the pressure in openHatch',
      actions: [{ edit: 'dock.js', find: 'if (!this.equalized()) {', replace: 'if (station.dock.pressure < 101) {' }],
      expect: 'mitigated',
      failed: ['EVA prep is approved'],
    },
    heavy: {
      name: 'Compare the pressure in openHatch and in the EVA prep',
      actions: [
        { edit: 'dock.js', find: 'if (!this.equalized()) {', replace: 'if (station.dock.pressure < 101) {' },
        { edit: 'eva.js', find: 'equalized: station.dock.equalized()', replace: 'equalized: station.dock.pressure >= 101' },
      ],
      expect: 'fixed',
      sites: ['fn:station.dock.openHatch', 'fn:station.eva.prep'],
      reasons: [/downstream/],
    },
  },
};
