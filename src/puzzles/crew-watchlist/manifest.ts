// Incident #146: Sickbay has no vitals for Dr. Osei or Eng. Toll.
// Cause: Dr. Osei typed the watchlist (sickbay.watchlist) as "RUIZ, OSEI, TOLL",
// with a space after each comma, and station.med.watchlist() splits it on the
// comma alone. So the ids are "RUIZ", " OSEI" and " TOLL": Earth's medical feed
// answers 404 for the two with a space in front, and the flight surgeon turns
// down the daily report, which names the same three.
// Principal fix: split(/\s*,\s*/) in station.med.watchlist. Storing
// "RUIZ,OSEI,TOLL" in sickbay.watchlist is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Sickbay reads the vitals and files the report as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const WATCHED = ['RUIZ', 'OSEI', 'TOLL'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-watchlist',
  scripts: ['config.js', 'med.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › no vitals from Earth \(404\)/ },
    { level: 'warn', text: /^sickbay › daily report rejected \(422\)/ },
  ],

  seedStorage: {
    // Typed in by Dr. Osei this morning, the way people type lists.
    'sickbay.watchlist': 'RUIZ, OSEI, TOLL',
    'sickbay.units': JSON.stringify({ temp: 'C' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.med.watchlist', 'storage:sickbay.watchlist'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one token',
    where: 'med.js › station.med.watchlist',
    diff: [
      { kind: '-', text: "    return raw.split(',').filter(Boolean);" },
      { kind: '+', text: '    return raw.split(/\\s*,\\s*/).filter(Boolean);' },
    ],
    explanation:
      'Dr. Osei typed the watchlist the way people type lists: RUIZ, OSEI, TOLL, with a space after each comma. ' +
      'station.med.watchlist split it on the comma alone, so the ids came out as RUIZ, " OSEI" and " TOLL", and Earth has nobody called " OSEI". ' +
      'Splitting on the comma and any spaces around it fixes the cards and the daily report at once. ' +
      'Storing the list without the spaces works too, until someone types it again.',
  },

  healed: 'Every watched crew member has vitals again.',
  prTitle: 'fix(med): trim names on the watchlist',
  reviewOpener: 'Osei can see herself again, which she says is a relief.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: "Earth has no crew member ' OSEI' or ' TOLL', and turns down the daily report", sites: [] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'GET /api/crew/vitals/%20OSEI answers 404. %20 is a space, in front of the id',
      sites: ['fn:station.med.loadVitals', 'fn:station.med.dailyReport'],
    },
    {
      tool: 'Application',
      title: 'The data',
      detail: 'sickbay.watchlist holds RUIZ, OSEI, TOLL, with a space after each comma',
      sites: ['storage:sickbay.watchlist'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'station.med.watchlist splits on the comma alone, so the spaces stay in the ids',
      sites: ['fn:station.med.watchlist'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Every card on the watchlist has its answer from Earth: vitals, or none.
  booted() {
    const cards = [...document.querySelectorAll<HTMLElement>('#sickbay .watch-card')];
    return cards.length > 0 && cards.every((card) => card.dataset.vitals !== 'pending');
  },

  // A card on the watchlist with no vitals.
  symptomPresent() {
    const cards = [...document.querySelectorAll<HTMLElement>('#sickbay .watch-card')];
    return !cards.length || cards.some((card) => card.dataset.vitals !== 'ok');
  },

  hiddenTests: [
    {
      name: 'Vitals load for everyone on the watchlist',
      run: (ctx) =>
        eventually(ctx, async () => {
          const loaded = (await ctx.ground('vitals')).map((entry) => entry.id);
          return WATCHED.every((id) => loaded.includes(id));
        }),
    },
    {
      name: 'The daily medical report names all three',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('report')).some(
            (entry) => Array.isArray(entry.data?.crew) && [...entry.data.crew].sort().join() === [...WATCHED].sort().join(),
          ),
        ),
    },
    {
      name: 'Kip’s vitals load',
      async run(ctx) {
        // Kip isn't on the watchlist, so only this probe asks Earth for him.
        const asked = Date.now();
        try {
          await station().med.loadVitals('KIP');
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('vitals')).some((entry) => entry.id === 'KIP' && entry.at >= asked);
      },
    },
  ],

  hints: [
    { text: 'Quack. Ruiz’s vitals load. What’s different about the two names that don’t?' },
    {
      text: 'Quack. Open Network and click the failing request for Osei’s vitals.',
      show: { panel: 'network', request: '/api/crew/vitals/%20OSEI' },
    },
    {
      text:
        "Quack. Let’s read it. The request URL ends in /api/crew/vitals/%20OSEI. %20 is a space, so the station asked Earth for ' OSEI' " +
        "with a space in front, and Earth answers 404: No crew member ' OSEI'.",
      show: { panel: 'network', request: '/api/crew/vitals/%20OSEI' },
    },
    {
      text: 'Quack. Where does the station get that list of names? Look at what Dr. Osei saved in the Application panel.',
      show: { panel: 'application', key: 'sickbay.watchlist' },
    },
    {
      text:
        'Quack. sickbay.watchlist says RUIZ, OSEI, TOLL with a space after each comma, ' +
        'and station.med.watchlist in med.js splits on the comma alone, so the spaces stay.',
      show: { panel: 'sources', file: 'med.js', fn: 'station.med.watchlist' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 08:14:02', color: '#6FD3FF', text: 'Localhost, Mission Control. Flight surgeon is missing two crew in today’s medical report.' },
    {
      afterMs: 4800,
      who: 'DR OSEI 08:14:37',
      color: '#7FE0D0',
      text: 'I added myself and Toll to the watchlist this morning. Now we are both missing. Coincidence, probably.',
    },
    { afterMs: 10400, who: 'CMDR RUIZ 08:15:01', color: '#FF8A8A', text: 'AM I THE ONLY ONE WITH A HEARTBEAT', shout: true },
  ],

  verify: {
    reference: {
      name: 'Split the watchlist on the commas and the spaces around them',
      actions: [{ edit: 'med.js', find: "split(',')", replace: 'split(/\\s*,\\s*/)' }],
      expect: 'clean',
      sites: ['fn:station.med.watchlist'],
    },
    clean: [
      {
        name: 'Store the watchlist without the spaces',
        actions: [{ storage: 'sickbay.watchlist', set: 'RUIZ,OSEI,TOLL' }],
        expect: 'clean',
        sites: ['storage:sickbay.watchlist'],
      },
    ],
    tempting: {
      name: 'Trim the id where the vitals are read',
      actions: [{ edit: 'med.js', find: 'encodeURIComponent(id)', replace: 'encodeURIComponent(id.trim())' }],
      expect: 'mitigated',
      failed: ['The daily medical report names all three'],
    },
    heavy: {
      name: 'Trim the ids in both places that send them to Earth',
      actions: [
        { edit: 'med.js', find: 'encodeURIComponent(id)', replace: 'encodeURIComponent(id.trim())' },
        { edit: 'med.js', find: 'const crew = this.watchlist();', replace: 'const crew = this.watchlist().map((id) => id.trim());' },
      ],
      expect: 'fixed',
      sites: ['fn:station.med.dailyReport', 'fn:station.med.loadVitals'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
