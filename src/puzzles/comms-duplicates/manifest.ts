// Incident #177: Only the first message reaches Earth.
// Cause: Kip added idempotency keys so a retry is never delivered twice, and
// queue() gives each message its own message.key. But station.comms.send()
// sends 'Idempotency-Key': this.key, the one key made when Ground Link loaded.
// Earth delivers the first message under it, then sees the same key with a
// different message and refuses the rest (409). Telemetry goes through send too.
// Principal fix: 'Idempotency-Key': message.key in send.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Ground Link sends its outbox one message after another as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const MESSAGES = ['msg-ruiz-1771', 'msg-osei-1772', 'msg-toll-1773', 'msg-kip-1774'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-duplicates',
  scripts: ['config.js', 'comms.js', 'telemetry.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5, now with idempotency keys (Kip). Each message arrives at most once.' },
  clues: [
    // Ground Link warns about every message and reading Earth turns down.
    { level: 'warn', text: /^comms › / },
    { level: 'warn', text: /^telemetry › / },
    // Earth's 409s, as Chrome prints them.
    { level: 'error', text: /status of 409 \(Conflict\)/ },
  ],

  seedStorage: {
    'comms.drafts': JSON.stringify([{ to: 'Earth', text: 'Happy birthday, Mom' }]),
    'comms.prefs': JSON.stringify({ retries: 'forever' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.comms.send'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one word',
    where: 'comms.js › station.comms.send',
    diff: [
      { kind: '-', text: "      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': this.key }," },
      { kind: '+', text: "      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': message.key }," },
    ],
    explanation:
      'An idempotency key names one message, so that sending it again is recognised as a retry. ' +
      'queue() gave every message a key of its own, but send() put this.key on every request: one key, made when Ground Link loaded. ' +
      'Earth delivered the first message under it, then took every other message as a retry of that one with a different body, and refused it. ' +
      'Using message.key in send fixes the outbox and telemetry together. Setting this.key before each send in flush leaves telemetry on the last key used.',
  },

  healed: 'Every message reaches Earth.',
  prTitle: 'fix(comms): one idempotency key per message',
  reviewOpener: 'Four messages, four keys, four deliveries. Kip’s feature works now.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Ruiz’s message is delivered; Osei’s, Toll’s and Kip’s say Rejected · duplicate, and telemetry is rejected', sites: [] },
    {
      tool: 'Network',
      title: 'The requests',
      detail: 'Every /api/comms/messages request carries the same Idempotency-Key, and Earth answers 409: was already used for msg-ruiz-1771',
      sites: ['fn:station.comms.flush', 'fn:station.telemetry.report'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'queue gives each message its own key, but send puts this.key, made once at load, on every request',
      sites: ['fn:station.comms.send'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return messages.length >= 4 && messages.every((message) => message.dataset.msgState === 'delivered' || message.dataset.msgState === 'rejected');
  },

  symptomPresent() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return messages.length < 4 || messages.some((message) => message.dataset.msgState !== 'delivered');
  },

  hiddenTests: [
    {
      name: 'All four queued messages reach Earth',
      run: (ctx) =>
        eventually(ctx, async () => {
          const delivered = (await ctx.ground('message')).map((entry) => entry.id);
          return MESSAGES.every((id) => delivered.includes(id));
        }),
    },
    {
      name: 'Telemetry reaches Earth',
      async run(ctx) {
        const id = ctx.uid('tlm');
        await station().telemetry.report({ id, o2: 20.8, co2: 0.05 });
        return (await ctx.ground('telemetry')).some((entry) => entry.id === id);
      },
    },
    {
      name: 'A retried message isn’t delivered twice',
      async run(ctx) {
        const id = ctx.uid('msg');
        try {
          station().comms.queue({ id, from: 'Mission Control', time: '17:30', text: 'Radio check. Reply once.' });
          const message = station().comms.outbox.at(-1);
          await station().comms.flush();
          // The reply went missing, so Ground Link sends the same message again.
          await station().comms.send(message);
        } catch {
          // the ground station's log decides, not the client
        }
        const log = await ctx.ground();
        return (
          log.filter((entry) => entry.kind === 'message' && entry.id === id).length === 1 &&
          log.filter((entry) => entry.kind === 'replay' && entry.id === id).length === 1
        );
      },
    },
  ],

  hints: [
    { text: 'Quack. The first message gets through. What do the others have in common with it?' },
    {
      text: 'Quack. Open two different /api/comms/messages requests and compare their request headers.',
      show: { panel: 'network', request: '/api/comms/messages' },
    },
    {
      text:
        'Quack. Let’s read it. Every request carries the same Idempotency-Key. Earth uses that key to spot retries, ' +
        'so it takes the second message as a retry of the first with a different body, and answers 409: was already used.',
      show: { panel: 'network', request: '/api/comms/messages' },
    },
    {
      text: 'Quack. Each message already gets its own key when it’s queued. Look at what queue does, then at what send puts in the header.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.queue' },
    },
    {
      text: 'Quack. station.comms.send in comms.js uses this.key, one key made when the station loaded, instead of message.key. Telemetry goes through send too.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.send' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 17:25:04', color: '#6FD3FF', text: 'Localhost, Mission Control. We have one message from you, four times, with four different texts. That’s not how keys work.' },
    { afterMs: 4800, who: 'CMDR RUIZ 17:25:33', color: '#FF8A8A', text: 'I SENT FOUR MESSAGES. EARTH HAS ONE. WHICH ONE', shout: true },
    { afterMs: 10400, who: 'kip 17:25:59', color: '#C3B1FF', text: 'i added idempotency keys so nothing gets sent twice. youre welcome' },
  ],

  verify: {
    reference: {
      name: 'Send each message under its own key',
      actions: [{ edit: 'comms.js', find: "'Idempotency-Key': this.key", replace: "'Idempotency-Key': message.key" }],
      expect: 'clean',
      sites: ['fn:station.comms.send'],
    },
    tempting: {
      name: 'Set the key before each send in flush',
      actions: [{ edit: 'comms.js', find: '        await this.send(message);', replace: '        this.key = message.key;\n        await this.send(message);' }],
      expect: 'mitigated',
      failed: ['Telemetry reaches Earth'],
    },
    heavy: {
      name: 'Set the key before each send in flush and in telemetry',
      actions: [
        { edit: 'comms.js', find: '        await this.send(message);', replace: '        this.key = message.key;\n        await this.send(message);' },
        { edit: 'telemetry.js', find: '      await station.comms.send(message);', replace: '      station.comms.key = message.key;\n      await station.comms.send(message);' },
      ],
      expect: 'fixed',
      sites: ['fn:station.comms.flush', 'fn:station.telemetry.report'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
