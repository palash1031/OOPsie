// Incident #142: Messages to Earth are stuck on "Sending…".
// Cause: a leftover feature flag (station.flags.lowBandwidthComms) switches comms
// to plain text; the ground station only accepts JSON and answers 415.
// Principal fix: turn the stale flag off. Editing the 'text' branch in
// loadConfig also counts as clean.
import type { PuzzleManifest } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-uplink',
  scripts: ['config.js', 'comms.js', 'telemetry.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: {
    name: 'Ground Link',
    rootId: 'ground-link',
    comment:
      'Station Localhost, Comms module.\n' +
      "     #ground-link is the station's own app, loaded from /station/comms-uplink/ (with your saved edits).\n" +
      "     The game itself (clock, code panel, duck) lives in #oopsie's shadow root.",
  },
  clues: [{ level: 'warn', text: /^comms › uplink rejected by ground \(415\)/ }],

  seedStorage: {
    'station.flags': JSON.stringify({ lowBandwidthComms: true, newDockingUI: false }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'comms.drafts': JSON.stringify([{ to: 'Earth', text: 'Happy birthday, Mom' }]),
    'ui.theme': 'dark',
  },

  fixSites: ['storage:station.flags', 'fn:station.loadConfig'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one value',
    where: 'localStorage › station.flags',
    diff: [
      { kind: '-', text: '"lowBandwidthComms": true' },
      { kind: '+', text: '"lowBandwidthComms": false' },
    ],
    explanation:
      'During the solar flare, Kip switched on lowBandwidthComms to squeeze comms down to plain text, and never switched it off. ' +
      'Earth only accepts JSON, so every uplink came back 415. Turn the flag off and the outbox, telemetry and retries all recover, ' +
      'with no code change and nothing else touched.',
  },

  healed: 'The outbox is moving again.',
  prTitle: 'fix(comms): get messages to Earth again',
  reviewOpener: "Uplink's back, so the Commander has stopped yelling.",
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Outbox stuck on “Sending…”', sites: [] },
    { tool: 'Console', title: 'First clue', detail: 'Every retry rejected with a 415', sites: [] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'Content-Type: text/plain, body "[object Object]"',
      sites: ['fn:station.comms.serialize', 'fn:station.comms.buildHeaders', 'fn:station.comms.send', 'fn:station.comms.flush', 'fn:station.telemetry.report'],
    },
    {
      tool: 'Application',
      title: 'Root cause',
      detail: 'station.flags still has lowBandwidthComms on, left over from the solar flare',
      sites: ['storage:station.flags', 'fn:station.loadConfig'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. The station’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return document.querySelectorAll('#ground-link .msg').length >= 4;
  },

  symptomPresent() {
    const messages = document.querySelectorAll<HTMLElement>('#ground-link .msg');
    if (messages.length < 4) return true;
    return [...messages].some((message) => message.dataset.msgState !== 'delivered');
  },

  hiddenTests: [
    {
      name: 'Queued messages reached Earth',
      async run(ctx) {
        for (const id of ['msg-ruiz-1401', 'msg-osei-1402', 'msg-toll-1403', 'msg-kip-1404']) {
          if (!(await ctx.groundReceived(id))) return false;
        }
        return true;
      },
    },
    {
      name: 'New messages reach Earth',
      async run(ctx) {
        const id = ctx.uid('check');
        try {
          await station().comms.send({ id, from: 'Mission Control', text: 'Radio check' });
        } catch {
          // the ground station's log decides, not the client
        }
        return ctx.groundReceived(id);
      },
    },
    {
      name: 'Telemetry reaches Earth',
      async run(ctx) {
        const id = ctx.uid('telemetry');
        try {
          await station().telemetry.report({ id, o2: 20.9, co2: 0.04 });
        } catch {
          // the ground station's log decides, not the client
        }
        return ctx.groundReceived(id);
      },
    },
  ],

  hints: [
    { text: 'Quack. What is Comms actually sending to Earth?' },
    {
      text: 'Quack. Open the Network panel and look at the request headers on /uplink.',
      show: { panel: 'network', request: '/uplink' },
    },
    {
      text:
        'Quack. Let’s read it. In the request headers, Content-Type is the label for what’s in the body, and it says text/plain. ' +
        'The Payload tab shows the body: [object Object], not the message. ' +
        'Earth answers 415 Unsupported Media Type, which means “I don’t take that format”. ' +
        'The Response tab says it expected application/json but got text/plain. ' +
        'Earth only reads JSON, so every message bounces.',
      show: { panel: 'network', request: '/uplink' },
    },
    {
      text: 'Quack. So why would the station send plain text? Comms reads its format from station.config. Look at where station.config comes from.',
      show: { panel: 'sources', file: 'config.js', fn: 'station.loadConfig' },
    },
    {
      text:
        'Quack. Here’s where it starts. station.loadConfig() in config.js switches comms to plain text whenever the lowBandwidthComms flag is on. ' +
        'That flag is saved in the browser’s localStorage, under station.flags. The Application panel shows it. ' +
        'Kip turned it on during the solar flare and never turned it off. It’s still true.',
      show: { panel: 'application', key: 'station.flags' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:02:11', color: '#6FD3FF', text: "Localhost, this is Mission Control. We've lost your uplink. Do you copy?" },
    { afterMs: 4800, who: 'CMDR RUIZ 14:02:40', color: '#FF8A8A', text: 'WHY IS EARTH NOT ANSWERING MY MESSAGES', shout: true },
    { afterMs: 10400, who: 'kip 14:03:05', color: '#C3B1FF', text: 'ok so i might have changed one tiny thing during the solar flare. probably unrelated' },
  ],

  verify: {
    reference: {
      name: 'Turn off the stale flag in localStorage',
      actions: [{ storage: 'station.flags', json: 'lowBandwidthComms', value: false }],
      expect: 'clean',
      sites: ['storage:station.flags'],
    },
    clean: [
      {
        name: 'Send JSON from the flag branch of loadConfig',
        actions: [{ edit: 'config.js', find: "config.comms.encoding = 'text';", replace: "config.comms.encoding = 'json';" }],
        expect: 'clean',
        sites: ['fn:station.loadConfig'],
      },
    ],
    tempting: {
      name: 'Patch send() only',
      actions: [
        { edit: 'comms.js', find: 'headers: this.buildHeaders(),', replace: "headers: { 'Content-Type': 'application/json' }," },
        {
          edit: 'comms.js',
          find: 'body: this.serialize({ id: message.id, from: message.from, text: message.text }),',
          replace: 'body: JSON.stringify({ id: message.id, from: message.from, text: message.text }),',
        },
      ],
      expect: 'mitigated',
      failed: ['Telemetry reaches Earth'],
    },
    heavy: {
      name: 'Clear all of localStorage',
      actions: [{ clearStorage: true }],
      expect: 'fixed',
      // Four keys removed: three of them the crew's, and four tokens where one would do.
      reasons: [/side effects/, /^Fix is 4 tokens/],
    },
  },
};
