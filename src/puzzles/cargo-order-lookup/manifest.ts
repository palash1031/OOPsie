// Incident #157: Earth can't find the Commander's coffee filter order.
// Cause: Earth's order ids grew past Number.MAX_SAFE_INTEGER. The raw response
// says "id": 9007199254740993, and response.json() rounds it to …992. Earth also
// sends "idStr": "9007199254740993", but station.cargo.trackingId(order) returns
// order.id, so tracking and delivery confirmation both ask Earth for an order
// that doesn't exist.
// Principal fix: return order.idStr in trackingId.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** The Commander's coffee filters, as Earth numbers the order. */
const FILTERS = '9007199254740993';

/** Polls Earth's log for up to 2 s: Stowage tracks and confirms as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The watched order's card, as Stowage shows it. */
const watchCard = () => document.querySelector<HTMLElement>('#stowage .order.watch');

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-order-lookup',
  scripts: ['config.js', 'cargo.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when Earth can't find an order it asks about.
  clues: [{ level: 'warn', text: /^stowage › (tracking order|delivery confirmation for order) \d+ failed \(404\)/ }],

  seedStorage: {
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'cargo.watch': JSON.stringify(['coffee filters']),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.cargo.trackingId'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one token',
    where: 'cargo.js › station.cargo.trackingId',
    diff: [
      { kind: '-', text: '    return order.id;' },
      { kind: '+', text: '    return order.idStr;' },
    ],
    explanation:
      'Earth’s order ids grew past 9007199254740991, the biggest whole number a JavaScript number holds exactly, so JSON.parse rounded 9007199254740993 to 9007199254740992. ' +
      'Earth sends every id again as a string, idStr, for exactly this reason. ' +
      'trackingId is the one place Stowage picks which id to use, so returning idStr there fixes tracking and the delivery confirmation at once. ' +
      'Patching only the tracking call leaves the confirmation asking Earth about an order that doesn’t exist.',
  },

  healed: 'Earth found the order.',
  prTitle: "fix(cargo): use Earth's string ids",
  reviewOpener: 'Earth found the order. It was one digit away the whole time.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Tracking order 9007199254740992 · Earth: not found (404), and the delivery confirmation failed', sites: [] },
    { tool: 'Network', title: 'First clue', detail: 'GET /api/cargo/orders/9007199254740992 → 404: No order 9007199254740992. Did you mean 9007199254740993?', sites: [] },
    {
      tool: 'Network',
      title: 'The data',
      detail: 'Earth’s open orders: id 9007199254740992 beside idStr "9007199254740993", the same order one apart',
      sites: ['fn:station.cargo.track', 'fn:station.cargo.confirm', 'fn:station.cargo.load'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'trackingId returns order.id, which JSON.parse rounded. idStr keeps every digit',
      sites: ['fn:station.cargo.trackingId'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the watched order's tracking, one way or the other.
  booted() {
    const state = watchCard()?.dataset.tracking;
    return state === 'found' || state === 'missing';
  },

  symptomPresent() {
    return watchCard()?.dataset.tracking !== 'found';
  },

  hiddenTests: [
    {
      name: 'Tracking reaches the coffee filter order',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('track')).some((entry) => entry.id === FILTERS)),
    },
    {
      name: 'Delivery is confirmed for the right order',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('confirm')).some((entry) => entry.id === FILTERS && entry.data?.received === 12)),
    },
    {
      name: 'Another big-number order tracks',
      async run(ctx) {
        try {
          // A fresh list from Earth with one more order in it, number 9007199254740995.
          const orders = await station().cargo.load('/api/cargo/orders?probe=' + encodeURIComponent(ctx.uid('probe')));
          await station().cargo.track(orders.find((order: { item: string; qty: number }) => order.item === 'Tea' && order.qty === 2));
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('track')).some((entry) => entry.id === '9007199254740995');
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says 9007199254740992 doesn’t exist, and suggests …993. Where did the station get its number?' },
    {
      text: 'Quack. Open /api/cargo/orders in Network and compare each order’s id with its idStr.',
      show: { panel: 'network', request: '/api/cargo/orders' },
    },
    {
      text:
        'Quack. Let’s read it. id shows 9007199254740992 and idStr says 9007199254740993: the same order, one apart. ' +
        'JavaScript numbers are exact only up to 9007199254740991, so JSON.parse rounds a bigger id. The string copy keeps every digit.',
      show: { panel: 'network', request: '/api/cargo/orders' },
    },
    {
      text: 'Quack. Earth sends idStr for exactly this reason. Find where Stowage picks which id to use for an order.',
      show: { panel: 'sources', file: 'cargo.js' },
    },
    {
      text: 'Quack. station.cargo.trackingId in cargo.js returns order.id, the rounded number. Tracking and delivery confirmation both use it.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.trackingId' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 16:20:11', color: '#6FD3FF', text: 'Localhost, Mission Control. Logistics can’t find the order you’re asking about. Off by one, they say.' },
    { afterMs: 4800, who: 'CMDR RUIZ 16:20:39', color: '#FF8A8A', text: 'THE COFFEE FILTERS EXIST. I ORDERED THEM. I HAVE A RECEIPT', shout: true },
    { afterMs: 10400, who: 'ENG TOLL 16:21:02', color: '#9FB3D9', text: 'Earth’s order numbers got long this quarter. Very long.' },
  ],

  verify: {
    reference: {
      name: 'Use the id Earth sends as a string',
      actions: [{ edit: 'cargo.js', find: 'return order.id;', replace: 'return order.idStr;' }],
      expect: 'clean',
      sites: ['fn:station.cargo.trackingId'],
    },
    tempting: {
      name: 'Track by idStr in track() only',
      actions: [
        {
          edit: 'cargo.js',
          find: '  async track(order) {\n    const id = this.trackingId(order);',
          replace: '  async track(order) {\n    const id = order.idStr;',
        },
      ],
      expect: 'mitigated',
      failed: ['Delivery is confirmed for the right order'],
    },
    heavy: {
      name: 'Quote the big ids before JSON.parse sees them, in load()',
      actions: [
        {
          edit: 'cargo.js',
          find: '    const data = await response.json();\n    return data.orders;',
          replace:
            '    const text = await response.text();\n' +
            '    const data = JSON.parse(text.replace(/"id":\\s*(\\d{16,})/g, \'"id": "$1"\'));\n' +
            '    return data.orders;',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.cargo.load'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
