// Incident #175: Helm refuses to plot: “no GPS lock”.
// Cause: station.helm.hasFlag(status, flag) returns status & flag === flag. === binds
// tighter than &, so that's status & (flag === flag), which is status & 1. Earth's
// status 6 is GPS (4) plus star tracker (2), and bit 1 is off, so Helm sees neither.
// The plotter, the health report and the sensor strip all ask hasFlag.
// Principal fix: (status & flag) === flag. Boolean(status & flag) is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Helm reads the status first, then plots and reports. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-gps-lock',
  scripts: ['config.js', 'helm.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. Knows exactly where it is, as long as Earth says so.' },
  clues: [
    { level: 'warn', text: /^helm › no GPS lock \(status 6\), refusing to plot/ },
    { level: 'warn', text: /^helm › health report rejected \(409\): Health report disagrees with status 6: gps and star tracker are both up/ },
  ],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.sensors': JSON.stringify({ show: ['gps', 'stars'] }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.hasFlag'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was a pair of brackets',
    where: 'helm.js › station.helm.hasFlag',
    diff: [
      { kind: '-', text: '    return status & flag === flag;' },
      { kind: '+', text: '    return (status & flag) === flag;' },
    ],
    explanation:
      'In JavaScript, === binds tighter than &, so status & flag === flag means status & (flag === flag). flag === flag is true, which counts as 1, ' +
      'so hasFlag only ever looked at bit 1, and status 6 (GPS 4 plus star tracker 2) has bit 1 off. The brackets Kip took out were doing all the work. ' +
      'The plotter, the health report and the sensor strip all ask hasFlag, so that’s where the fix belongs.',
  },

  healed: 'Helm sees the GPS lock.',
  prTitle: 'fix(nav): bracket the flag check',
  reviewOpener: 'Helm sees what Earth sees: GPS and stars, both locked.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'helm › no GPS lock (status 6), refusing to plot', sites: ['fn:station.helm.plotCourse'] },
    {
      tool: 'Network',
      title: 'Earth disagrees',
      detail: 'POST /api/nav/health answers 409: Health report disagrees with status 6: gps and star tracker are both up',
      sites: ['fn:station.helm.reportHealth', 'fn:station.ui.sensorLine'],
    },
    { tool: 'Console', title: 'Ask the Console', detail: 'station.helm.hasFlag(6, 4) answers 0, though 6 is 110 in binary', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'hasFlag returns status & flag === flag, which JavaScript reads as status & (flag === flag): status & 1',
      sites: ['fn:station.helm.hasFlag'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // The plotter and the health report both have an answer.
  booted() {
    const plot = document.querySelector<HTMLElement>('#helm .plotter-card')?.dataset.state;
    const health = document.querySelector<HTMLElement>('#helm .health-card')?.dataset.state;
    return (plot === 'plotted' || plot === 'refused') && (health === 'sent' || health === 'rejected');
  },

  // Helm hasn't plotted the next leg.
  symptomPresent() {
    return document.querySelector<HTMLElement>('#helm .plotter-card')?.dataset.state !== 'plotted';
  },

  hiddenTests: [
    {
      name: 'Helm plots with the GPS lock',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('plot')).some((entry) => entry.id === 'PLOT-12')),
    },
    {
      name: 'Nav health matches Earth’s status',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('health')).some((entry) => entry.id === 'NAV-HEALTH' && entry.data?.gps === true && entry.data?.star === true),
        ),
    },
    {
      name: 'A status without GPS reports no lock',
      async run(ctx) {
        const id = ctx.uid('HEALTH');
        try {
          // Status 2: the star tracker is up, GPS isn't.
          await station().helm.reportHealth(id, 2);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('health')).some((entry) => entry.id === id && entry.data?.gps === false && entry.data?.star === true);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says status 6 means GPS and star tracker are both up. Why does Helm see neither?' },
    {
      text: 'Quack. Read the Console warning about the GPS lock, then ask the Console: station.helm.hasFlag(6, 4).',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. Let’s read it. hasFlag(6, 4) answers 0, which counts as false. But 6 in binary is 110, so the bit worth 4 is set. ' +
        'Earth’s 409 agrees: gps and star tracker are both up.',
      show: { panel: 'network', request: '/api/nav/health' },
    },
    {
      text: 'Quack. In JavaScript, === binds tighter than &. So status & flag === flag doesn’t do what it looks like it does.',
      show: { panel: 'sources', file: 'helm.js' },
    },
    {
      text: 'Quack. station.helm.hasFlag in helm.js computes status & (flag === flag), which is status & 1. Put brackets around status & flag, the ones Kip took out.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.hasFlag' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 11:20:27', color: '#6FD3FF', text: 'Localhost, Mission Control. We see GPS and star tracker both locked. Status six. Helm says neither.' },
    { afterMs: 4800, who: 'ENG TOLL 11:20:51', color: '#9FB3D9', text: 'Status six. Bit two and bit four. Both set. I did it in binary.' },
    { afterMs: 10400, who: 'kip 11:21:14', color: '#C3B1FF', text: 'i tidied up hasFlag. took out some brackets that werent doing anything' },
  ],

  verify: {
    reference: {
      name: 'Put the brackets back in hasFlag',
      actions: [{ edit: 'helm.js', find: 'return status & flag === flag;', replace: 'return (status & flag) === flag;' }],
      expect: 'clean',
      sites: ['fn:station.helm.hasFlag'],
    },
    clean: [
      {
        name: 'Return Boolean(status & flag)',
        actions: [{ edit: 'helm.js', find: 'return status & flag === flag;', replace: 'return Boolean(status & flag);' }],
        expect: 'clean',
        sites: ['fn:station.helm.hasFlag'],
      },
    ],
    tempting: {
      name: 'Check the GPS bit straight in plotCourse',
      actions: [{ edit: 'helm.js', find: 'if (!this.hasFlag(status, this.GPS)) {', replace: 'if (!(status & 4)) {' }],
      expect: 'mitigated',
      failed: ['A status without GPS reports no lock', 'Nav health matches Earth’s status'],
    },
    heavy: {
      name: 'Check the bits straight in every consumer',
      actions: [
        { edit: 'helm.js', find: 'if (!this.hasFlag(status, this.GPS)) {', replace: 'if (!(status & this.GPS)) {' },
        {
          edit: 'helm.js',
          find: 'gps: this.hasFlag(status, this.GPS), star: this.hasFlag(status, this.STARS) }',
          replace: 'gps: (status & this.GPS) !== 0, star: (status & this.STARS) !== 0 }',
        },
        { edit: 'ui.js', find: 'helm.hasFlag(status, helm.GPS)', replace: 'status & helm.GPS' },
        { edit: 'ui.js', find: 'helm.hasFlag(status, helm.STARS)', replace: 'status & helm.STARS' },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.plotCourse', 'fn:station.helm.reportHealth', 'fn:station.ui.sensorLine'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
