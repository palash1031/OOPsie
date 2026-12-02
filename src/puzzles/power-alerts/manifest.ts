// Incident #179: "Grid alerts active", with no alerts.
// Cause: station.power.hasAlerts(state) returns state.alerts ? true : false. Earth
// sends alerts: [], and an empty array is truthy, so Gridline raises the banner,
// locks manual control of the breakers, and reports the grid to Earth as degraded
// with 0 alerts, which Earth turns down (409).
// Principal fix: state.alerts.length in hasAlerts.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Gridline reads the grid first, then reports it. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Taps a button the way the crew would, and waits up to 2 s for Earth to log a new entry of this kind and id. */
async function tapReaches(ctx: TestContext, selector: string, kind: string, id: string): Promise<boolean> {
  const before = (await ctx.ground(kind)).filter((entry) => entry.id === id).length;
  await ctx.tap(selector);
  return eventually(ctx, async () => (await ctx.ground(kind)).filter((entry) => entry.id === id).length > before);
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-alerts',
  scripts: ['config.js', 'power.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [{ level: 'warn', text: /^gridline › status report rejected by ground \(409\)/ }],

  seedStorage: {
    'power.prefs': JSON.stringify({ view: 'breakers' }),
    'power.breakerNames': JSON.stringify({ 'LS-2': 'Life support backup', 'LS-3': 'Galley' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.hasAlerts'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was .length',
    where: 'power.js › station.power.hasAlerts',
    diff: [
      { kind: '-', text: '    return state.alerts ? true : false;' },
      { kind: '+', text: '    return state.alerts.length ? true : false;' },
    ],
    explanation:
      'An array is an object, and every object counts as true in an if, even an empty one. ' +
      'So hasAlerts said yes to alerts: [], and the banner, the lockout and the report to Earth all believed it. ' +
      'The length says how many alerts there are, and 0 counts as false. ' +
      'Fixing hasAlerts fixes all three. Fixing the banner alone still tells Earth the grid is degraded.',
  },

  healed: 'No alerts, no lockout.',
  prTitle: 'fix(power): check the alert count',
  reviewOpener: 'No alerts, no banner, and Toll has his breakers back.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: '⚠ Grid alerts active · manual control locked, over a list that says No alerts', sites: [] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/power/status reports grid: "degraded" → 409: Reported degraded with 0 active alerts',
      sites: ['fn:station.power.report'],
    },
    { tool: 'Network', title: 'The data', detail: '/api/power/state sends alerts: [], an empty list', sites: ['fn:station.ui.render'] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'hasAlerts tests state.alerts itself, and an empty array is truthy',
      sites: ['fn:station.power.hasAlerts'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#gridline .alerts');
  },

  // The alerts banner is up, over an empty list.
  symptomPresent() {
    return !document.querySelector('#gridline .alerts') || !!document.querySelector('#gridline .alert-banner');
  },

  hiddenTests: [
    {
      name: 'Toll can toggle breaker LS-3',
      run: (ctx) => tapReaches(ctx, '#gridline [data-breaker="LS-3"]', 'toggle', 'LS-3'),
    },
    {
      name: 'Grid status reports nominal',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('status')).some((entry) => entry.data?.grid === 'nominal')),
    },
    {
      name: 'A real alert still raises the banner',
      async run(ctx) {
        const id = ctx.uid('status');
        try {
          await station().power.report(id, { alerts: [{ id: 'A1', text: 'Bus C overcurrent' }] });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('status')).some((entry) => entry.id === id && entry.data?.grid === 'degraded');
      },
    },
  ],

  hints: [
    { text: 'Quack. The alert list is empty. Why does Gridline still say alerts are active?' },
    {
      text: 'Quack. Open /api/power/state in Network and look at alerts in its Response.',
      show: { panel: 'network', request: '/api/power/state' },
    },
    {
      text:
        'Quack. Let’s read it. Earth sends alerts: [], an empty list. Yet the banner says Grid alerts active, and the report says degraded. ' +
        'In JavaScript an empty array counts as true in an if. Only its length tells you it’s empty.',
      show: { panel: 'network', request: '/api/power/state' },
    },
    {
      text: 'Quack. Find the one function that decides whether there are alerts. The banner, the lockout and Earth’s report all ask it.',
      show: { panel: 'sources', file: 'power.js' },
    },
    {
      text: 'Quack. station.power.hasAlerts in power.js tests state.alerts itself, which is always truthy. Test its length.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.hasAlerts' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:05:10', color: '#6FD3FF', text: 'Localhost, Mission Control. You report a degraded grid with zero alerts. We count zero too.' },
    { afterMs: 4800, who: 'ENG TOLL 14:05:38', color: '#9FB3D9', text: 'The alert list is empty. I can see the empty brackets. The banner cannot.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:06:01', color: '#FF8A8A', text: 'WHAT ALERT. SHOW ME THE ALERT', shout: true },
  ],

  verify: {
    reference: {
      name: 'Test how many alerts there are, not whether the list exists',
      actions: [{ edit: 'power.js', find: 'state.alerts ? true : false', replace: 'state.alerts.length ? true : false' }],
      expect: 'clean',
      sites: ['fn:station.power.hasAlerts'],
    },
    tempting: {
      name: 'Count the alerts where the banner and the lock are drawn',
      actions: [
        {
          edit: 'ui.js',
          find: 'const locked = !!power.state && power.hasAlerts(power.state);',
          replace: 'const locked = !!power.state && power.state.alerts.length > 0;',
        },
      ],
      expect: 'mitigated',
      failed: ['Grid status reports nominal'],
    },
    heavy: {
      name: 'Count the alerts in both places that ask',
      actions: [
        {
          edit: 'ui.js',
          find: 'const locked = !!power.state && power.hasAlerts(power.state);',
          replace: 'const locked = !!power.state && power.state.alerts.length > 0;',
        },
        { edit: 'power.js', find: "const grid = this.hasAlerts(state) ? 'degraded' : 'nominal';", replace: "const grid = state.alerts.length > 0 ? 'degraded' : 'nominal';" },
      ],
      expect: 'fixed',
      sites: ['fn:station.power.report', 'fn:station.ui.render'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
