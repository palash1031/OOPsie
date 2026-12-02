// Incident #187: Ground Link is rate-limited: "Too Many Requests".
// Cause: station.ui.mountSignal() runs on every render, and Kip's guard starts
// the signal meter's poller only if there isn't one: if (!this.poller) poller = …
// Without this., poller is an implicit global, this.poller stays null, and every
// render starts another poller. Earth allows one signal reading per 5 s, throttles
// the rest (429, Retry-After: 5), and throttles the outbox's uplink while Ground
// Link is over the limit.
// Principal fix: this.poller = setInterval(…) in mountSignal.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Ground Link sends its outbox once the meter has a lock. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const MESSAGES = ['msg-ruiz-1871', 'msg-osei-1872', 'msg-toll-1873', 'msg-kip-1874'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-signal',
  scripts: ['config.js', 'comms.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5. The signal meter is a meter, not a metronome.' },
  clues: [
    // Earth's 429s, for the signal polls and the uplink, as Chrome prints them.
    { level: 'error', text: /status of 429 \(Too Many Requests\)/ },
    // Ground Link warns if Earth won't tune the meter, or a poll can't reach it.
    { level: 'warn', text: /^comms › / },
  ],

  seedStorage: {
    'comms.drafts': JSON.stringify([{ to: 'Earth', text: 'Happy birthday, Mom' }]),
    'comms.signal': JSON.stringify({ band: 'S' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.ui.mountSignal'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was this.',
    where: 'ui.js › station.ui.mountSignal',
    diff: [
      { kind: '-', text: '      poller = setInterval(() => station.comms.poll(), station.config.comms.pollMs);' },
      { kind: '+', text: '      this.poller = setInterval(() => station.comms.poll(), station.config.comms.pollMs);' },
    ],
    explanation:
      'Kip’s guard checks this.poller, but the interval went into poller, with no this. In a plain script that quietly makes a global, window.poller, ' +
      'so this.poller stayed null and every render started one more poller. Earth allows one signal reading per 5 s, so it throttled the meter, ' +
      'and then everything else from Ground Link, the outbox included. Storing the interval on the screen makes the guard work: one poller, one reading every 6 s.',
  },

  healed: 'The signal meter is calm again.',
  prTitle: 'fix(comms): store the poller on the screen',
  reviewOpener: 'One poller, one request every six seconds. Earth has stopped throttling you.',
  trail: [
    {
      tool: 'Network',
      title: 'The flood',
      detail: '/api/comms/signal goes out in bursts, and Earth answers 429 Too Many Requests with Retry-After: 5; the outbox’s /uplink gets 429s too',
      sites: ['fn:station.comms.poll', 'fn:station.comms.flush'],
    },
    { tool: 'Console', title: 'The guard', detail: 'station.ui.poller is null, and window.poller is a number', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'mountSignal checks this.poller but stores the interval in poller, a global, so every render starts another poller',
      sites: ['fn:station.ui.mountSignal'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return (
      messages.length >= 4 &&
      (messages.every((message) => message.dataset.msgState === 'delivered') || messages.some((message) => message.dataset.msgState === 'throttled'))
    );
  },

  // The outbox can't get a message out while Earth throttles Ground Link.
  symptomPresent() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return messages.length < 4 || messages.some((message) => message.dataset.msgState !== 'delivered');
  },

  hiddenTests: [
    {
      name: 'The queued messages reach Earth',
      run: (ctx) =>
        eventually(ctx, async () => {
          const received = (await ctx.ground('uplink')).map((entry) => entry.id);
          return MESSAGES.every((id) => received.includes(id));
        }),
    },
    {
      name: 'The signal meter polls at most once per 5 s',
      async run(ctx) {
        await ctx.wait(3000);
        return (await ctx.ground('throttled')).length === 0;
      },
    },
    {
      name: 'A new message sends',
      async run(ctx) {
        const id = ctx.uid('msg');
        try {
          await station().comms.send({ id, from: 'Mission Control', text: 'Radio check' });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('uplink')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. The signal meter should ask Earth once every 6 seconds. How often is it asking?' },
    {
      text: 'Quack. Open Network and count the /api/comms/signal requests, then open one of the red ones.',
      show: { panel: 'network', request: '/api/comms/signal' },
    },
    {
      text:
        'Quack. Let’s read it. The /api/comms/signal requests come in pairs, and Earth answers the second of each pair with 429 Too Many Requests and Retry-After: 5. ' +
        'Earth allows one signal reading per 5 s. While it’s throttling, the outbox’s messages get 429s too.',
      show: { panel: 'network', request: '/api/comms/signal' },
    },
    {
      text: 'Quack. Kip’s guard is supposed to start just one poller. Ask the Console for station.ui.poller, and then for window.poller.',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. station.ui.mountSignal in ui.js checks this.poller but stores the interval in poller, with no this, which makes a global. ' +
        'this.poller stays null, so every render starts another poller.',
      show: { panel: 'sources', file: 'ui.js', fn: 'station.ui.mountSignal' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 18:45:03', color: '#6FD3FF', text: 'Localhost, Mission Control. You are asking for signal strength several times a second. It is the same as a second ago.' },
    { afterMs: 4800, who: 'ENG TOLL 18:45:31', color: '#9FB3D9', text: 'Signal meter polls every six seconds. On paper.' },
    { afterMs: 10400, who: 'kip 18:45:56', color: '#C3B1FF', text: 'i added a guard so it only starts one poller. its right there' },
  ],

  verify: {
    reference: {
      name: 'Store the poller on the screen',
      actions: [{ edit: 'ui.js', find: '      poller = setInterval(', replace: '      this.poller = setInterval(' }],
      expect: 'clean',
      sites: ['fn:station.ui.mountSignal'],
    },
    tempting: {
      name: 'Silence the signal meter from the Console',
      actions: [{ console: 'station.comms.poll = () => {};' }],
      expect: 'mitigated',
      failed: ['A new message sends', 'The queued messages reach Earth', 'The signal meter polls at most once per 5 s'],
    },
    heavy: {
      name: 'Start the poller once in boot, and drop the guard',
      actions: [
        {
          edit: 'ui.js',
          find:
            '    if (!this.poller) {\n      poller = setInterval(() => station.comms.poll(), station.config.comms.pollMs);\n' +
            '      station.comms.poll();\n    }\n',
          replace: '    // The poller starts once, in boot.\n',
        },
        {
          edit: 'boot.js',
          find: '  station.comms.tune().then(() => station.ui.render());',
          replace:
            '  station.comms.tune().then(() => {\n    station.ui.render();\n' +
            '    station.ui.poller = setInterval(() => station.comms.poll(), station.config.comms.pollMs);\n    station.comms.poll();\n  });',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.boot', 'fn:station.ui.mountSignal'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
