// Incident #153: Earth's messages stay unread, and receipts keep failing.
// Cause: Earth answers a read receipt with 204 No Content: success, and no body.
// station.comms.request() always returns response.json(), which throws on an
// empty body, so the station takes every receipt for a failure and sends it
// again (2 s later, then every 6 s). Earth already has it, and answers 409.
// The drafts sync goes through request() too, and gets a 204 as well.
// Principal fix: return null for a 204 in request(), instead of parsing it.
import type { GroundEntry, PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

/** Polls Earth's log for up to 2 s: Ground Link sends its receipts and drafts once the inbox has loaded. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** A copy the station took for a failure goes out again 2 s later. Waits until that would have shown up. */
async function waitForRetries(ctx: TestContext, entries: GroundEntry[]): Promise<void> {
  const last = Math.max(...entries.map((entry) => entry.at));
  await ctx.wait(Math.min(2500, Math.max(0, last + 2500 - Date.now())));
}

const MESSAGES = ['m-1', 'm-2', 'm-3'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-inbox',
  scripts: ['config.js', 'comms.js', 'inbox.js', 'drafts.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5. Read receipts are on. Kip’s mom insisted.' },
  clues: [
    // The station warns about every receipt and drafts sync it takes for a failure.
    { level: 'warn', text: /^inbox › / },
    { level: 'warn', text: /^drafts › / },
    // Earth's 409s for the copies it already has, as Chrome prints them.
    { level: 'error', text: /status of 409 \(Conflict\)/ },
  ],

  seedStorage: {
    'comms.drafts': JSON.stringify([{ to: 'Mom', text: 'thank you!!' }]),
    'comms.inbox.prefs': JSON.stringify({ sort: 'newest' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.comms.request'],
  referenceFixSize: 8,
  reference: {
    headline: 'The Principal fix was one check for 204',
    where: 'comms.js › station.comms.request',
    diff: [
      { kind: '-', text: '    return response.json();' },
      { kind: '+', text: '    return response.status === 204 ? null : response.json();' },
    ],
    explanation:
      '204 No Content is a success with an empty body, on purpose: Earth has nothing to say back about a receipt. ' +
      'request() parsed every reply as JSON, and an empty body isn’t JSON, so each receipt that worked looked like a failure and went out again, ' +
      'and Earth answered the copies with 409. Checking for 204 in request() fixes the receipts and the drafts sync at once. ' +
      'Catching the error where receipts are sent leaves the drafts retrying, and an empty catch in request() hides every other error too.',
  },

  healed: 'Earth’s messages are marked read.',
  prTitle: 'fix(comms): treat 204 as success with no body',
  reviewOpener: 'One receipt per message, and Kip’s mom has stopped counting.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'inbox › receipt for m-1 failed: SyntaxError … Unexpected end of JSON input', sites: [] },
    {
      tool: 'Network',
      title: 'The replies',
      detail: 'The first /api/comms/receipts got 204 No Content; the copies get 409: Receipt for m-1 already recorded',
      sites: ['fn:station.inbox.markRead', 'fn:station.inbox.readAll', 'fn:station.drafts.sync'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'request() always calls response.json(), and a 204 has no body to parse',
      sites: ['fn:station.comms.request'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const mail = [...document.querySelectorAll<HTMLElement>('#ground-link .mail')];
    return mail.length >= 3 && mail.every((message) => message.dataset.receipt !== 'sending');
  },

  // Earth's messages stay bold: no receipt went through.
  symptomPresent() {
    const mail = [...document.querySelectorAll<HTMLElement>('#ground-link .mail')];
    return mail.length < 3 || mail.some((message) => message.dataset.receipt !== 'sent');
  },

  hiddenTests: [
    {
      name: 'Each message from Earth is acknowledged once',
      async run(ctx) {
        let receipts: GroundEntry[] = [];
        const all = await eventually(ctx, async () => {
          receipts = await ctx.ground('receipt');
          return MESSAGES.every((id) => receipts.some((entry) => entry.id === id));
        });
        if (!all) return false;
        await waitForRetries(ctx, receipts);
        const log = await ctx.ground();
        return (
          MESSAGES.every((id) => log.filter((entry) => entry.kind === 'receipt' && entry.id === id).length === 1) &&
          !log.some((entry) => entry.kind === 'duplicate' && entry.data?.of === 'receipt')
        );
      },
    },
    {
      name: 'Drafts sync once',
      async run(ctx) {
        let saved: GroundEntry[] = [];
        if (!(await eventually(ctx, async () => (saved = await ctx.ground('drafts')).length > 0))) return false;
        await waitForRetries(ctx, saved);
        const log = await ctx.ground();
        return log.filter((entry) => entry.kind === 'drafts').length === 1 && !log.some((entry) => entry.kind === 'duplicate' && entry.data?.of === 'drafts');
      },
    },
    {
      name: 'The inbox asks Earth for newer messages',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('sync')).some((entry) => entry.data?.since === 'm-3')),
    },
  ],

  hints: [
    { text: 'Quack. Earth says it got the receipts. Why does the station keep sending them?' },
    {
      text: 'Quack. Read the warning in the Console, then find the first /api/comms/receipts request in Network, the one that isn’t red.',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. Let’s read it. The first receipt got 204 No Content: success, with an empty body on purpose. ' +
        "The Console then says SyntaxError: Failed to execute 'json' on 'Response': Unexpected end of JSON input, " +
        'so the station thought it failed and sent it again, and Earth answers 409: Receipt for m-1 already recorded.',
      show: { panel: 'network', request: '/api/comms/receipts' },
    },
    {
      text: 'Quack. Every Ground Link request goes through one helper. Look at what it does with every response.',
      show: { panel: 'sources', file: 'comms.js' },
    },
    {
      text: 'Quack. station.comms.request in comms.js always calls response.json(), and a 204 has no body to parse. Draft sync goes through it too.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.request' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:05:12', color: '#6FD3FF', text: 'Localhost, Mission Control. We are getting your read receipts. Again. And again.' },
    { afterMs: 4800, who: 'kip 14:05:40', color: '#C3B1FF', text: 'mom says she can see i read her message eleven times' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:06:02', color: '#FF8A8A', text: 'WHY IS EVERYTHING STILL BOLD', shout: true },
  ],

  verify: {
    reference: {
      name: 'Return nothing for a 204 instead of parsing it',
      actions: [{ edit: 'comms.js', find: 'return response.json();', replace: 'return response.status === 204 ? null : response.json();' }],
      expect: 'clean',
      sites: ['fn:station.comms.request'],
    },
    clean: [
      {
        name: 'Return early for a 204',
        actions: [{ edit: 'comms.js', find: '    return response.json();', replace: '    if (response.status === 204) return null;\n    return response.json();' }],
        expect: 'clean',
        sites: ['fn:station.comms.request'],
      },
    ],
    tempting: {
      name: 'Treat a failed receipt as sent',
      actions: [
        {
          edit: 'inbox.js',
          find: "    await station.comms.request('POST', station.config.comms.receipts, { id: message.id });",
          replace: "    try {\n      await station.comms.request('POST', station.config.comms.receipts, { id: message.id });\n    } catch (error) {}",
        },
      ],
      expect: 'mitigated',
      failed: ['Drafts sync once'],
    },
    heavy: {
      name: 'Swallow the parse error in request()',
      actions: [
        {
          edit: 'comms.js',
          find: '    return response.json();',
          replace: '    try {\n      return await response.json();\n    } catch (error) {}',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.comms.request'],
      reasons: [/hides errors/],
    },
  },
};
