// Incident #171: Gridline says breaker LS-2 is closed. It's open.
// Cause: station.power.breakerClosed(id) asks Earth, so it's async and returns a
// Promise. station.power.ensureClosed(id) tests it without await, and a Promise is
// always truthy, so every breaker is "already closed" and LS-2, the life support
// backup, never gets closed. Earth's readings say closed: false, and Earth turns
// down eclipse readiness (409).
// Principal fix: async ensureClosed, and if (await this.breakerClosed(id)).
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Gridline reads the grid first, then the breakers. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-breakers',
  scripts: ['config.js', 'power.js', 'checklist.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [{ level: 'warn', text: /^gridline › eclipse readiness rejected by ground \(409\)/ }],

  seedStorage: {
    'power.prefs': JSON.stringify({ view: 'breakers' }),
    'power.breakerNames': JSON.stringify({ 'LS-2': 'Life support backup' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.ensureClosed'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was async and await',
    where: 'power.js › station.power.ensureClosed',
    diff: [
      { kind: '-', text: '  ensureClosed(id) {' },
      { kind: '-', text: "    if (this.breakerClosed(id)) return 'already closed';" },
      { kind: '+', text: '  async ensureClosed(id) {' },
      { kind: '+', text: "    if (await this.breakerClosed(id)) return 'already closed';" },
    ],
    explanation:
      'breakerClosed asks Earth, so it’s async: it hands back a Promise at once, and the answer comes later. ' +
      'ensureClosed tested the Promise itself, and any object counts as true in an if, so every breaker was “already closed” and LS-2 never got closed. ' +
      'Awaiting the answer fixes the eclipse prep and the night checklist together. ' +
      'Closing every eclipse breaker without asking works too, but it cycles breakers that are carrying a feed.',
  },

  healed: 'Breaker LS-2 is really closed.',
  prTitle: 'fix(power): await the breaker check',
  reviewOpener: 'LS-2 is closed for real, and life support has its backup feed.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/power/eclipse-ready → 409: LS-2 is open: life support has no backup feed',
      sites: ['fn:station.power.prepEclipse'],
    },
    {
      tool: 'Network',
      title: 'The reading',
      detail: 'GET /api/power/breakers/LS-2 says "closed": false, while the panel says closed ✓',
      sites: ['fn:station.ui.renderHTML'],
    },
    {
      tool: 'Console',
      title: 'The experiment',
      detail: 'station.power.breakerClosed(\'LS-2\') gives back a Promise, not true or false',
      sites: ['fn:station.power.breakerClosed'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'ensureClosed tests that Promise without await, and a Promise is always truthy',
      sites: ['fn:station.power.ensureClosed'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const feed = document.querySelector<HTMLElement>('#gridline .feed[data-breaker="LS-2"]');
    return !!feed && feed.dataset.feed !== 'unknown';
  },

  // Earth reads the life support backup feed as off.
  symptomPresent() {
    const feed = document.querySelector<HTMLElement>('#gridline .feed[data-breaker="LS-2"]');
    return !feed || feed.dataset.feed !== 'on';
  },

  hiddenTests: [
    {
      name: 'LS-2 gets closed',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('close')).some((entry) => entry.id === 'LS-2')),
    },
    {
      name: 'Eclipse readiness is confirmed',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('ready')).length > 0),
    },
    {
      name: 'A breaker that’s already closed isn’t cycled',
      async run(ctx) {
        try {
          // The night checklist asks about every breaker. LS-1 is closed and carrying the main feed.
          await station().checklist.verify();
        } catch {
          // the ground station's log decides, not the client
        }
        await ctx.wait(300); // a close nobody waited for still lands
        return !(await ctx.ground('close')).some((entry) => entry.id === 'LS-1');
      },
    },
  ],

  hints: [
    { text: 'Quack. Gridline says LS-2 is closed, and Earth says it’s open. How does Gridline find out?' },
    {
      text: 'Quack. Open /api/power/breakers/LS-2 in Network and read its Response.',
      show: { panel: 'network', request: '/api/power/breakers/LS-2' },
    },
    {
      text:
        'Quack. Let’s read it. Earth says closed: false, yet the panel says LS-2 closed. ' +
        'So Gridline asked, got the right answer, and didn’t wait for it.',
      show: { panel: 'network', request: '/api/power/breakers/LS-2' },
    },
    {
      text: 'Quack. Try it in the Console: station.power.breakerClosed(\'LS-2\'). Look at what comes back. It isn’t true or false.',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. breakerClosed returns a Promise, and a Promise is always truthy. ' +
        'station.power.ensureClosed in power.js checks it without await, so it never closes the breaker.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.ensureClosed' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:08:12', color: '#6FD3FF', text: 'Localhost, Mission Control. You report LS-2 closed. Our telemetry says open. One of us is wrong, and it isn’t telemetry.' },
    { afterMs: 4800, who: 'ENG TOLL 14:08:40', color: '#9FB3D9', text: 'I asked Gridline. It says closed. I asked the breaker. It says open.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:09:02', color: '#FF8A8A', text: 'SOMEBODY CLOSE THE BREAKER. WITH THEIR HANDS IF NECESSARY', shout: true },
  ],

  verify: {
    reference: {
      name: 'Make ensureClosed async, and await the breaker check',
      actions: [
        { edit: 'power.js', find: 'ensureClosed(id) {', replace: 'async ensureClosed(id) {' },
        { edit: 'power.js', find: 'if (this.breakerClosed(id))', replace: 'if (await this.breakerClosed(id))' },
      ],
      expect: 'clean',
      sites: ['fn:station.power.ensureClosed'],
    },
    tempting: {
      name: 'Close LS-2 by hand in the Console',
      actions: [{ console: "station.power.close('LS-2')" }],
      expect: 'mitigated',
      failed: ['Eclipse readiness is confirmed', 'LS-2 gets closed'],
    },
    heavy: {
      name: 'Close every eclipse breaker without asking',
      actions: [{ edit: 'power.js', find: 'this.prepared[id] = await this.ensureClosed(id);', replace: 'this.prepared[id] = await this.close(id);' }],
      expect: 'fixed',
      sites: ['fn:station.power.prepEclipse'],
      reasons: [/downstream/],
    },
  },
};
