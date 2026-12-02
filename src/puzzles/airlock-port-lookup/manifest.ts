// Incident #186: Earth says the station has no PORT-2.
// Cause: dock.assignments in localStorage maps Mule C-9 to "P\u041ERT-2", whose O is
// the Cyrillic letter U+041E: Kip pasted it from the Russian docking manual. It
// looks exactly like PORT-2, but Earth matches port names letter for letter, so
// the lookup (GET /api/dock/ports/P%D0%9ERT-2) gets a 404 and the berth a 422.
// Principal fix: retype the O in dock.assignments. No code change.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** PORT-2 with a Cyrillic O (U+041E), as Kip pasted it. */
const LOOKALIKE = 'P\u041ERT-2';

/** Polls Earth's log for up to 2 s: the lookup and the berth go out as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-port-lookup',
  scripts: ['config.js', 'dock.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. Objects in the window are closer than they appear.' },
  clues: [
    { level: 'warn', text: /^dockmaster › port lookup failed \(404\): No port '.+'\. Ports are PORT-1 to PORT-4\.$/ },
    { level: 'warn', text: /^dockmaster › berth assignment rejected \(422\): No port '.+' to berth / },
    { level: 'warn', text: /^dockmaster › (port map unavailable \(\d{3}\)|berth assignment rejected \(409\))/ },
  ],

  seedStorage: {
    // Kip pasted the port name from the Russian docking manual.
    'dock.assignments': JSON.stringify({ Kestrel: 'PORT-1', 'Mule C-9': LOOKALIKE }),
    'dock.prefs': JSON.stringify({ map: 'ports' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['storage:dock.assignments'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one retyped letter',
    where: 'localStorage › dock.assignments',
    diff: [
      { kind: '-', text: 'dock.assignments › Mule C-9: "' + LOOKALIKE + '"   (that O is Cyrillic, U+041E)' },
      { kind: '+', text: 'dock.assignments › Mule C-9: "PORT-2"' },
    ],
    explanation:
      'Kip copied PORT-2 from the Russian docking manual, and its O is the Cyrillic letter \u041E, which looks exactly like the Latin O. ' +
      'Earth matches port names letter for letter, so it had no port by that name, and turned down the berth too. ' +
      'The URL gives it away: a URL has to percent-encode a letter outside plain ASCII, so the lookup asked for P%D0%9ERT-2. ' +
      'Retype the O in dock.assignments and both go through, with no code change. Teaching portFor to swap the letter would leave the stored name wrong for everything else that reads it.',
  },

  healed: 'Earth knows PORT-2 again.',
  prTitle: 'fix(dock): retype the port name in plain letters',
  reviewOpener: 'PORT-2, spelled in the alphabet Earth expects. Mule C-9 has a berth.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'GET /api/dock/ports/P%D0%9ERT-2 gets a 404: No port \'' + LOOKALIKE + '\'. Ports are PORT-1 to PORT-4. %D0%9E is one non-ASCII letter',
      sites: ['fn:station.dock.portFor'],
    },
    { tool: 'Network', title: 'The berth', detail: 'POST /api/dock/berth is turned down with a 422 for the same name', sites: [] },
    {
      tool: 'Application',
      title: 'Root cause',
      detail: 'dock.assignments maps Mule C-9 to PORT-2 spelled with a Cyrillic O, pasted from the Russian docking manual',
      sites: ['storage:dock.assignments'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the next arrival's port lookup, one way or the other.
  booted() {
    const state = document.querySelector<HTMLElement>('#dockmaster .lookup')?.dataset.state;
    return state === 'found' || state === 'failed';
  },

  symptomPresent() {
    return document.querySelector<HTMLElement>('#dockmaster .lookup')?.dataset.state !== 'found';
  },

  hiddenTests: [
    {
      name: 'Mule C-9’s port resolves',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('port')).some((entry) => entry.data?.port === 'PORT-2')),
    },
    {
      name: 'The berth assignment reaches Earth',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('berth')).some((entry) => entry.data?.vehicle === 'Mule C-9' && entry.data?.port === 'PORT-2')),
    },
    {
      name: 'Another vehicle’s port resolves',
      async run(ctx) {
        const id = ctx.uid('LOOKUP');
        try {
          await station().dock.portFor({ vehicle: 'Probe', port: 'PORT-4' }, id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('port')).some((entry) => entry.id === id && entry.data?.port === 'PORT-4');
      },
    },
  ],

  hints: [
    { text: 'Quack. PORT-2 is on the map. Why can’t Earth find it?' },
    {
      text: 'Quack. Open the failing /api/dock/ports request and read its Request URL closely.',
      show: { panel: 'network', request: '/api/dock/ports/P%D0%9ERT-2' },
    },
    {
      text:
        'Quack. Let’s read it. The URL ends in P%D0%9ERT-2, where PORT-2 would be plain letters. ' +
        '%D0%9E is how a URL writes one non-English character. So the O in that name isn’t the Latin letter O.',
      show: { panel: 'network', request: '/api/dock/ports/P%D0%9ERT-2' },
    },
    {
      text: 'Quack. Where does Dockmaster get the port name for Mule C-9? Look in the Application panel.',
      show: { panel: 'application', key: 'dock.assignments' },
    },
    {
      text: 'Quack. dock.assignments maps Mule C-9 to PORT-2 spelled with a Cyrillic O, copied from the Russian manual. Retype the O.',
      show: { panel: 'application', key: 'dock.assignments' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 16:44:09', color: '#6FD3FF', text: 'Localhost, Mission Control. We have no record of a port called… that. Please spell it.' },
    { afterMs: 4800, who: 'kip 16:44:37', color: '#C3B1FF', text: 'i copied the port name from the russian docking manual. it looks exactly the same' },
    { afterMs: 10400, who: 'ENG TOLL 16:45:02', color: '#9FB3D9', text: 'PORT-2 is right there. I can see it out of the window.' },
  ],

  verify: {
    reference: {
      name: 'Retype the O in Mule C-9’s port',
      actions: [{ storage: 'dock.assignments', json: 'Mule C-9', value: 'PORT-2' }],
      expect: 'clean',
      sites: ['storage:dock.assignments'],
    },
    tempting: {
      name: 'Fix the assignment in the Console',
      actions: [{ console: "station.dock.assignments['Mule C-9'] = 'PORT-2'" }],
      expect: 'mitigated',
      failed: ['Mule C-9’s port resolves', 'The berth assignment reaches Earth'],
    },
    heavy: {
      name: 'Swap the Cyrillic O for a Latin one in portFor',
      actions: [{ edit: 'dock.js', find: 'encodeURIComponent(arrival.port)', replace: "encodeURIComponent(arrival.port.replace('\\u041E', 'O'))" }],
      expect: 'fixed',
      sites: ['fn:station.dock.portFor'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
