// Incident #156: The hatch lockdown won't go away.
// Cause: ui.js hides the lockdown overlay correctly (overlay.hidden = !locked),
// but station.css gives `#dockmaster .lockdown` display: flex, and any author
// rule that sets display beats the browser's [hidden] { display: none }. So
// the overlay stays on screen and eats every tap on the hatch and the suit locker.
// Principal fix: `#dockmaster .lockdown:not([hidden]) {` in station.css.
// Adding a `.lockdown[hidden] { display: none; }` rule is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Taps a button the way the crew would, and waits up to 2 s for Earth to log a new entry of this kind. */
async function tapReaches(ctx: TestContext, selector: string, kind: string): Promise<boolean> {
  const before = (await ctx.ground(kind)).length;
  await ctx.tap(selector);
  for (let i = 0; i < 10; i++) {
    if ((await ctx.ground(kind)).length > before) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Whether Cycle airlock was covered the last time it was in view. It starts covered: the hatch boots locked down. */
let lastCovered = true;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-lockdown',
  scripts: ['config.js', 'dock.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. Please do not wedge the hatch open with the Commander’s mug.' },
  clues: [{ level: 'warn', text: /^dockmaster › self-test: .+ is covered by / }],

  seedStorage: {
    'dock.prefs': JSON.stringify({ pressureUnit: 'kPa', chime: true }),
    'airlock.suits': JSON.stringify([{ id: 'EMU-2', owner: 'TOLL' }]),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['file:station.css'],
  referenceFixSize: 7,
  reference: {
    headline: 'The Principal fix was one selector',
    where: 'station.css',
    diff: [
      { kind: '-', text: '#dockmaster .lockdown {' },
      { kind: '+', text: '#dockmaster .lockdown:not([hidden]) {' },
    ],
    explanation:
      'The station did hide the overlay: ui.js sets hidden as soon as the pressure check passes. ' +
      "But the hidden attribute only works through the browser's built-in display: none, and any rule of yours that sets display wins over it. " +
      'Giving the lockdown its flex layout only while it isn’t hidden lets hidden hide it again, and a real lockdown still covers the hatch.',
  },

  healed: 'The lockdown overlay is gone.',
  prTitle: 'fix(dock): let hidden hide the lockdown',
  reviewOpener: 'The airlock cycles, and the Commander has stopped pressing the button.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'The station’s self-test: Cycle airlock is covered by div.lockdown', sites: [] },
    { tool: 'Elements', title: 'The overlay', detail: '<div class="lockdown" hidden>, still on screen', sites: ['fn:station.ui.render'] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'station.css gives .lockdown display: flex, which beats the hidden attribute',
      sites: ['file:station.css'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#dockmaster .pressure[data-pressure="passed"]');
  },

  // The symptom: a tap on Cycle airlock doesn't reach it. Hit-tested like a crew tap, skipping the game's own layers.
  symptomPresent() {
    const button = document.querySelector<HTMLElement>('#dockmaster .cycle-btn');
    if (!button) return true;
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (!box.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return lastCovered; // out of view: as last seen
    const game = document.getElementById('oopsie');
    const top = document.elementsFromPoint(x, y).find((el) => el !== game);
    lastCovered = !top || !button.contains(top);
    return lastCovered;
  },

  hiddenTests: [
    {
      name: 'The crew can cycle the airlock',
      run: (ctx) => tapReaches(ctx, '#dockmaster .cycle-btn', 'cycle'),
    },
    {
      name: 'The crew can check out a suit',
      run: (ctx) => tapReaches(ctx, '#dockmaster .suit-btn', 'suit'),
    },
    {
      name: 'A real lockdown still blocks the hatch',
      async run(ctx) {
        station().dock.setLocked(true);
        try {
          await ctx.wait(100);
          const before = (await ctx.ground('cycle')).length;
          await ctx.tap('#dockmaster .cycle-btn');
          await ctx.wait(1000);
          return (await ctx.ground('cycle')).length === before;
        } finally {
          station().dock.setLocked(false);
        }
      },
    },
  ],

  hints: [
    { text: 'Quack. The pressure check passed. Should the lockdown overlay still be showing?' },
    {
      text: 'Quack. Open Elements and find the lockdown overlay. Look at its attributes.',
      show: { panel: 'elements' },
    },
    {
      text:
        'Quack. Let’s read it. The overlay is a div with class lockdown and a hidden attribute, so the station did hide it. ' +
        'Yet it’s still on screen, covering Cycle airlock. Something in the stylesheet is overriding hidden.',
      show: { panel: 'elements' },
    },
    {
      text:
        'Quack. The hidden attribute only works through the browser’s default display: none, and any CSS rule that sets display beats it. ' +
        'Find the rule for .lockdown.',
      show: { panel: 'sources', file: 'station.css' },
    },
    {
      text: 'Quack. In station.css, #dockmaster .lockdown sets display: flex, which wins over hidden. Only give it flex when it isn’t hidden.',
      show: { panel: 'sources', file: 'station.css' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:05:31', color: '#6FD3FF', text: 'Localhost, Mission Control. Pressure check passed on our side. Why is your airlock still locked down?' },
    { afterMs: 4800, who: 'ENG TOLL 14:05:58', color: '#9FB3D9', text: 'The overlay has hidden on it. I can see the attribute. It is not hidden.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:06:20', color: '#FF8A8A', text: 'I HAVE PRESSED CYCLE FORTY TIMES', shout: true },
  ],

  verify: {
    reference: {
      name: 'Only give the lockdown its flex layout when it isn’t hidden',
      actions: [{ edit: 'station.css', find: '#dockmaster .lockdown {', replace: '#dockmaster .lockdown:not([hidden]) {' }],
      expect: 'clean',
      sites: ['file:station.css'],
    },
    clean: [
      {
        name: 'Add a rule that hides the lockdown when it’s hidden',
        actions: [{ edit: 'station.css', append: '#dockmaster .lockdown[hidden] { display: none; }' }],
        expect: 'clean',
        sites: ['file:station.css'],
      },
    ],
    tempting: {
      name: 'Raise Cycle airlock above the overlay',
      actions: [{ edit: 'station.css', append: '#dockmaster .cycle-btn { position: relative; z-index: 5; }' }],
      expect: 'mitigated',
      failed: ['The crew can check out a suit', 'A real lockdown still blocks the hatch'],
    },
    heavy: {
      name: 'Hide the overlay from JavaScript in render()',
      actions: [
        {
          edit: 'ui.js',
          find: 'overlay.hidden = !dock.locked;',
          replace: "overlay.hidden = !dock.locked;\n    overlay.style.display = dock.locked ? '' : 'none';",
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.ui.render'],
      reasons: [/downstream/],
    },
  },
};
