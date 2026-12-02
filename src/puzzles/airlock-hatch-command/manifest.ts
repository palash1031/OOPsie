// Incident #192: Hatch commands are refused: "Method Not Allowed".
// Cause: station.dock.update(path, body), the helper every hatch command and suit
// status goes through, sends method: 'PUT'. Earth's updated hatch controller takes
// partial updates only as PATCH, and answers anything else 405, Allow: GET, PATCH.
// Principal fix: method: 'PATCH' in update.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the hatch command and the suit update go out as the station boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** update()'s request, as the station sends it. */
const SEND_PUT =
  '    const response = await fetch(path, {\n' +
  "      method: 'PUT',\n" +
  "      headers: { 'Content-Type': 'application/json' },\n" +
  '      body: JSON.stringify(body),\n' +
  '    });\n';

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'airlock-hatch-command',
  scripts: ['config.js', 'dock.js', 'suits.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Dockmaster', rootId: 'dockmaster', comment: 'Dockmaster v2. Close the hatch behind you. Yes, you, Kip.' },
  clues: [
    { level: 'warn', text: /^dockmaster › (hatch \w+ close|[\w-]+ status update) refused \(405\): Method Not Allowed$/ },
    { level: 'warn', text: /^dockmaster › hatch controller unavailable \(\d{3}\)/ },
  ],

  seedStorage: {
    'airlock.suits': JSON.stringify([{ id: 'EMU-2', owner: 'TOLL' }]),
    'dock.prefs': JSON.stringify({ pressureUnit: 'kPa', chime: true }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.dock.update'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one method',
    where: 'dock.js › station.dock.update',
    diff: [
      { kind: '-', text: "      method: 'PUT'," },
      { kind: '+', text: "      method: 'PATCH'," },
    ],
    explanation:
      'PUT means “replace the whole thing with this”, and PATCH means “change just these fields”. ' +
      'Earth’s updated hatch controller takes partial updates, like { open: false }, only as PATCH, and turns anything else away with 405 Method Not Allowed and an Allow header listing what it does take. ' +
      'update is the one helper every hatch command and suit status goes through, so changing its method fixes them all at once.',
  },

  healed: 'Hatch commands go through.',
  prTitle: 'fix(dock): send partial updates as PATCH',
  reviewOpener: 'Hatch B closed on the first try. Earth likes being asked the right way.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'dockmaster › hatch B close refused (405): Method Not Allowed', sites: [] },
    {
      tool: 'Network',
      title: 'Earth’s answer',
      detail: 'PUT /api/airlock/hatches/B gets a 405 Method Not Allowed, with the response header Allow: GET, PATCH',
      sites: ['fn:station.dock.closeHatch', 'fn:station.suits.setStatus'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'update in dock.js sends every update with method PUT',
      sites: ['fn:station.dock.update'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Dockmaster’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the hatch command, one way or the other.
  booted() {
    const state = document.querySelector<HTMLElement>('#dockmaster .command')?.dataset.state;
    return state === 'done' || state === 'refused';
  },

  symptomPresent() {
    return document.querySelector<HTMLElement>('#dockmaster .command')?.dataset.state !== 'done';
  },

  hiddenTests: [
    {
      name: 'Hatch B closes on command',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('hatch')).some((entry) => entry.id === 'B' && entry.data?.open === false)),
    },
    {
      name: 'Toll’s suit status updates',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('suit')).some((entry) => entry.id === 'EMU-2')),
    },
    {
      name: 'A new hatch command goes through',
      async run(ctx) {
        const probe = ctx.uid('CMD');
        try {
          await station().dock.update('/api/airlock/hatches/C', { open: false, probe });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('hatch')).some((entry) => entry.id === 'C' && entry.data?.probe === probe);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth’s controller is up. Why does it refuse the hatch commands?' },
    {
      text: 'Quack. Open the failing request for hatch B and read its status and response headers.',
      show: { panel: 'network', request: '/api/airlock/hatches/B' },
    },
    {
      text:
        'Quack. Let’s read it. Earth answers 405 Method Not Allowed, and its Allow header says GET, PATCH. The request went out as PUT. ' +
        'Earth’s hatch API takes partial updates, and only accepts them as PATCH.',
      show: { panel: 'network', request: '/api/airlock/hatches/B' },
    },
    {
      text: 'Quack. Find the helper Dockmaster uses to send updates to Earth. Suit status goes through it too.',
      show: { panel: 'sources', file: 'dock.js' },
    },
    {
      text: 'Quack. station.dock.update in dock.js sends every update with method PUT. Change it to PATCH.',
      show: { panel: 'sources', file: 'dock.js', fn: 'station.dock.update' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 10:05:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Your hatch commands are bouncing off our controller.' },
    { afterMs: 4800, who: 'ENG TOLL 10:05:40', color: '#9FB3D9', text: 'Earth updated the hatch controller this week. I read the notes. Something about partial updates.' },
    { afterMs: 10400, who: 'kip 10:06:03', color: '#C3B1FF', text: 'PUT, PATCH, same thing. they both update stuff' },
  ],

  verify: {
    reference: {
      name: 'Send updates as PATCH',
      actions: [{ edit: 'dock.js', find: "method: 'PUT'", replace: "method: 'PATCH'" }],
      expect: 'clean',
      sites: ['fn:station.dock.update'],
    },
    tempting: {
      name: 'Close the hatch with its own PATCH',
      actions: [
        {
          edit: 'dock.js',
          find: "await this.update(station.config.dock.hatches + '/' + id, { open: false });",
          replace:
            "await fetch(station.config.dock.hatches + '/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ open: false }) });",
        },
      ],
      expect: 'mitigated',
      failed: ['A new hatch command goes through', 'Toll’s suit status updates'],
    },
    heavy: {
      name: 'Retry a 405 with the method from the Allow header',
      actions: [
        {
          edit: 'dock.js',
          find: SEND_PUT,
          replace:
            '    const send = (method) =>\n' +
            '      fetch(path, {\n' +
            '        method,\n' +
            "        headers: { 'Content-Type': 'application/json' },\n" +
            '        body: JSON.stringify(body),\n' +
            '      });\n' +
            "    let response = await send('PUT');\n" +
            '    if (response.status === 405) {\n' +
            '      // Earth says which methods it takes: retry with the first one that isn’t a read.\n' +
            "      response = await send(response.headers.get('Allow').split(', ').find((m) => m !== 'GET'));\n" +
            '    }\n',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.dock.update'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
