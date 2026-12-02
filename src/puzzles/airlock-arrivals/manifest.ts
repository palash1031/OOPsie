// Incident #164: The arrivals board puts Mule C-9 a month late.
// Cause: Earth books Mule C-9 for "2026-12-04". station.dock.parseArrival(s)
// splits the text and calls Date.UTC(y, m, d, 9, 30) with the month as written,
// 12. JavaScript months count from 0, so month 12 rolls over into January 2027.
// Every consumer gets its Date from parseArrival: the board, the arrival
// confirmation, and the hatch prep two hours before docking.
// Principal fix: Date.UTC(y, m - 1, d, 9, 30) in parseArrival.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the confirmation and the prep go out as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-arrivals',
  scripts: ['config.js', 'dock.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. Every arrival docks at 09:30 UTC. The Commander’s coffee is at 09:31.' },
  clues: [
    { level: 'warn', text: /^dockmaster › (arrival confirmation|hatch prep) rejected \(409\): / },
    { level: 'warn', text: /^dockmaster › arrivals board unavailable \(\d{3}\)/ },
  ],

  seedStorage: {
    'dock.prefs': JSON.stringify({ pressureUnit: 'kPa', chime: true }),
    'dock.board': JSON.stringify({ show: 'arrivals' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.dock.parseArrival'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'dock.js › station.dock.parseArrival',
    diff: [
      { kind: '-', text: '    return new Date(Date.UTC(y, m, d, 9, 30));' },
      { kind: '+', text: '    return new Date(Date.UTC(y, m - 1, d, 9, 30));' },
    ],
    explanation:
      'Earth writes dates the way people do, so December is 12. JavaScript’s Date.UTC counts months from 0, where December is 11, and month 12 rolls over into January of the next year. ' +
      'parseArrival is the one place Dockmaster turns Earth’s date into a time, so subtracting one there fixes the board, the arrival confirmation and the hatch prep at once. ' +
      'Correcting the month where each of them uses it leaves the next one you forget a month late.',
  },

  healed: 'The arrivals board has the right month.',
  prTitle: 'fix(dock): months start at zero',
  reviewOpener: 'Mule C-9 lands this month, and so do the coffee filters.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The board says Mule C-9 docks on 4 Jan 2027, 09:30 UTC', sites: ['fn:station.ui.formatArrival'] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/dock/prep sends "at": "2027-01-04T07:30:00.000Z", and Earth answers 409: Prep window 2027-01-04 doesn’t match Mule C-9’s arrival on 2026-12-04',
      sites: ['fn:station.dock.prepAt', 'fn:station.dock.confirm'],
    },
    { tool: 'Network', title: 'The data', detail: 'Earth’s /api/dock/arrivals says "date": "2026-12-04"', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'parseArrival hands the month as written, 12, to Date.UTC, which counts months from 0',
      sites: ['fn:station.dock.parseArrival'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#dockmaster .arrival .when')?.textContent;
  },

  // The board puts Mule C-9 anywhere but 4 December 2026.
  symptomPresent() {
    const when = document.querySelector('#dockmaster .arrival .when')?.textContent ?? '';
    return !when.includes('4 Dec 2026');
  },

  hiddenTests: [
    {
      name: 'Arrival is confirmed for 4 December',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('confirm')).some((entry) => entry.id === 'ARR-C9' && entry.data?.at === '2026-12-04T09:30:00.000Z')),
    },
    {
      name: 'Hatch prep is set two hours before',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('prep')).some((entry) => entry.data?.at === '2026-12-04T07:30:00.000Z')),
    },
    {
      name: 'A New Year’s Eve arrival parses right',
      async run(ctx) {
        const id = ctx.uid('ARR');
        try {
          await station().dock.confirm(id, '2026-12-31');
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('confirm')).some((entry) => entry.id === id && entry.data?.at === '2026-12-31T09:30:00.000Z');
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says the 4th of December. Where does January come from?' },
    {
      text: 'Quack. Open /api/dock/arrivals in Network and compare the date in its Response with the board.',
      show: { panel: 'network', request: '/api/dock/arrivals' },
    },
    {
      text:
        'Quack. Let’s read it. Earth sends "date": "2026-12-04". The board says 4 Jan 2027. ' +
        'In JavaScript dates, months count from 0: January is 0 and December is 11. Month 12 rolls over into January of the next year.',
      show: { panel: 'network', request: '/api/dock/arrivals' },
    },
    {
      text: 'Quack. Find where Dockmaster splits Earth’s date into year, month and day.',
      show: { panel: 'sources', file: 'dock.js' },
    },
    {
      text: 'Quack. station.dock.parseArrival in dock.js passes the month from the text, 12, straight to Date.UTC. Subtract one. Hatch prep uses the same date.',
      show: { panel: 'sources', file: 'dock.js', fn: 'station.dock.parseArrival' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 08:40:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Mule C-9 arrives on the fourth. Of this month.' },
    { afterMs: 4800, who: 'CMDR RUIZ 08:40:39', color: '#FF8A8A', text: 'MY COFFEE FILTERS ARE ON THAT SHIP. JANUARY IS NOT ACCEPTABLE', shout: true },
    { afterMs: 10400, who: 'kip 08:41:02', color: '#C3B1FF', text: 'december is month 12. everyone knows that. right?' },
  ],

  verify: {
    reference: {
      name: 'Count the month from zero in parseArrival',
      actions: [{ edit: 'dock.js', find: 'Date.UTC(y, m, d, 9, 30)', replace: 'Date.UTC(y, m - 1, d, 9, 30)' }],
      expect: 'clean',
      sites: ['fn:station.dock.parseArrival'],
    },
    tempting: {
      name: 'Subtract a month where the board shows it',
      actions: [{ edit: 'ui.js', find: '  formatArrival(at) {\n', replace: '  formatArrival(at) {\n    at = new Date(at.getTime());\n    at.setUTCMonth(at.getUTCMonth() - 1);\n' }],
      expect: 'mitigated',
      failed: ['Arrival is confirmed for 4 December', 'Hatch prep is set two hours before', 'A New Year’s Eve arrival parses right'],
    },
    heavy: {
      name: 'Subtract a month in the board, the hatch prep and the confirmation',
      actions: [
        { edit: 'ui.js', find: '  formatArrival(at) {\n', replace: '  formatArrival(at) {\n    at = new Date(at.getTime());\n    at.setUTCMonth(at.getUTCMonth() - 1);\n' },
        {
          edit: 'dock.js',
          find: '    return new Date(this.parseArrival(arrival.date).getTime() - station.config.dock.prepLeadHours * 3600000);',
          replace:
            '    const at = this.parseArrival(arrival.date);\n    at.setUTCMonth(at.getUTCMonth() - 1);\n    return new Date(at.getTime() - station.config.dock.prepLeadHours * 3600000);',
        },
        { edit: 'dock.js', find: '    const at = this.parseArrival(date);\n', replace: '    const at = this.parseArrival(date);\n    at.setUTCMonth(at.getUTCMonth() - 1);\n' },
      ],
      expect: 'fixed',
      sites: ['fn:station.dock.confirm', 'fn:station.dock.prepAt', 'fn:station.ui.formatArrival'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
