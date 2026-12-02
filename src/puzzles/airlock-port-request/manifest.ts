// Incident #149: Mule C-9 is told to dock at a port that's taken.
// Cause: station.ui.renderForm draws the old single-port form's hidden default,
// <input type="hidden" id="port" value="PORT-1">, inside the collapsed Advanced
// section, before the new <select id="port">. Two elements share one id, and
// getElementById('port') returns the first. So the docking request
// (station.dock.readForm) and the arrival checklist (station.checklist.prepare)
// both ask Earth for PORT-1, Kestrel's port, whatever the select says.
// Principal fix: rename the hidden input's id in renderForm. Deleting it is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the request and the prep go out as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const mule = (entry: { data?: { vehicle?: string; port?: string } }, port: string) => entry.data?.vehicle === 'Mule C-9' && entry.data?.port === port;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-port-request',
  scripts: ['config.js', 'dock.js', 'checklist.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. PORT-1 is Kestrel’s. It has always been Kestrel’s.' },
  clues: [
    { level: 'warn', text: /^dockmaster › (docking request|arrival prep) rejected \(409\): / },
    { level: 'warn', text: /^dockmaster › port map unavailable \(\d{3}\)/ },
  ],

  seedStorage: {
    'dock.plan': JSON.stringify({ vehicle: 'Mule C-9', port: 'PORT-3' }),
    'dock.prefs': JSON.stringify({ map: 'ports' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.ui.renderForm'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one id',
    where: 'ui.js › station.ui.renderForm',
    diff: [
      { kind: '-', text: '        \'<input type="hidden" id="port" value="PORT-1">\' +' },
      { kind: '+', text: '        \'<input type="hidden" id="port-default" value="PORT-1">\' +' },
    ],
    explanation:
      'An id names one element, but the docking form had two called port: the old form’s hidden default, PORT-1, tucked in the Advanced section, and the new select. ' +
      'getElementById returns the first one in the page, so the docking request and the arrival checklist both read PORT-1, whatever the crew picked. ' +
      'Renaming the hidden input, or deleting it, leaves one port in the form for every reader at once. Switching each reader to the select would leave the invalid HTML in place for the next one.',
  },

  healed: 'Docking requests ask for the right port.',
  prTitle: 'fix(dock): one element per id in the docking form',
  reviewOpener: 'Mule C-9 is cleared for PORT-3, which was free all along.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/dock/requests asks for "port": "PORT-1", and Earth answers 409: PORT-1 is occupied by Kestrel',
      sites: [],
    },
    {
      tool: 'Elements',
      title: 'The form',
      detail: 'Two elements with id="port": a hidden input in Advanced with PORT-1, then the select on PORT-3',
      sites: ['fn:station.dock.readForm', 'fn:station.checklist.prepare'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'renderForm draws the hidden input before the select, so getElementById(\'port\') finds the hidden one',
      sites: ['fn:station.ui.renderForm'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the docking request, one way or the other.
  booted() {
    const state = document.querySelector<HTMLElement>('#dockmaster .request-status')?.dataset.state;
    return state === 'cleared' || state === 'rejected';
  },

  symptomPresent() {
    const status = document.querySelector<HTMLElement>('#dockmaster .request-status');
    return !status || status.dataset.state !== 'cleared';
  },

  hiddenTests: [
    {
      name: 'Mule C-9 is cleared for PORT-3',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('dock')).some((entry) => mule(entry, 'PORT-3'))),
    },
    {
      name: 'The arrival checklist preps PORT-3',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('prep')).some((entry) => mule(entry, 'PORT-3'))),
    },
    {
      name: 'A request follows the form',
      async run(ctx) {
        const id = ctx.uid('REQ');
        const select = document.querySelector<HTMLSelectElement>('#dockmaster .dock-form select');
        if (!select) return false;
        const was = select.value;
        select.value = 'PORT-4';
        try {
          await station().dock.request(id);
        } catch {
          // the ground station's log decides, not the client
        } finally {
          select.value = was;
        }
        return (await ctx.ground('dock')).some((entry) => entry.id === id && entry.data?.port === 'PORT-4');
      },
    },
  ],

  hints: [
    { text: 'Quack. The form says PORT-3. Which port does the request actually ask for?' },
    {
      text: 'Quack. Open the failing /api/dock/requests request and read its Payload.',
      show: { panel: 'network', request: '/api/dock/requests' },
    },
    {
      text:
        'Quack. Let’s read it. The payload says port PORT-1, and Earth answers 409: PORT-1 is occupied by Kestrel. ' +
        'But the select on screen says PORT-3. So the station read the port from somewhere other than that select.',
      show: { panel: 'network', request: '/api/dock/requests' },
    },
    {
      text: 'Quack. Open Elements and expand the docking form, including the Advanced section. Look for two elements with the same id.',
      show: { panel: 'elements' },
    },
    {
      text:
        'Quack. station.ui.renderForm in ui.js draws a hidden input with id port before the select with id port. ' +
        'getElementById returns the first one, PORT-1, for the request and the checklist alike.',
      show: { panel: 'sources', file: 'ui.js', fn: 'station.ui.renderForm' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 13:52:10', color: '#6FD3FF', text: 'Localhost, Mission Control. Mule C-9 requests PORT-1. PORT-1 is occupied by Kestrel. Say again your port.' },
    { afterMs: 4800, who: 'CMDR RUIZ 13:52:41', color: '#FF8A8A', text: 'THE FORM SAYS PORT THREE. I CAN SEE IT SAYS PORT THREE', shout: true },
    { afterMs: 10400, who: 'kip 13:53:05', color: '#C3B1FF', text: 'the old dock form had a hidden default port. i left it in for backwards compatibility' },
  ],

  verify: {
    reference: {
      name: 'Give the hidden default its own id',
      actions: [{ edit: 'ui.js', find: 'id="port" value="PORT-1"', replace: 'id="port-default" value="PORT-1"' }],
      expect: 'clean',
      sites: ['fn:station.ui.renderForm'],
    },
    clean: [
      {
        name: 'Delete the hidden default',
        actions: [{ edit: 'ui.js', find: '\n        \'<input type="hidden" id="port" value="PORT-1">\' +', replace: '' }],
        expect: 'clean',
        sites: ['fn:station.ui.renderForm'],
      },
    ],
    tempting: {
      name: 'Read the select in readForm',
      actions: [{ edit: 'dock.js', find: "document.getElementById('port').value", replace: "document.querySelector('select#port').value" }],
      expect: 'mitigated',
      failed: ['The arrival checklist preps PORT-3'],
    },
    heavy: {
      name: 'Read the select in readForm and in the checklist',
      actions: [
        { edit: 'dock.js', find: "document.getElementById('port').value", replace: "document.querySelector('select#port').value" },
        { edit: 'checklist.js', find: "document.getElementById('port').value", replace: "document.querySelector('select#port').value" },
      ],
      expect: 'fixed',
      sites: ['fn:station.checklist.prepare', 'fn:station.dock.readForm'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
