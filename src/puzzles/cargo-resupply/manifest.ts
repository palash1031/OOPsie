// Incident #148: The resupply order bounces back from Earth.
// Cause: station.cargo.encode() already turns an order into JSON text, and
// station.cargo.send() posts JSON.stringify(this.encode(data)), so the text is
// encoded a second time and Earth receives one JSON string instead of an order
// object. Earth answers 422. The downmass list goes through send() too.
// Principal fix: body: this.encode(data) in send. Having encode return the object,
// so send stringifies it once, is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Stowage sends its paperwork as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The resupply order's card, as Stowage shows it. */
const resupplyCard = () => document.querySelector<HTMLElement>('#stowage .order[data-id="R-31"]');

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-resupply',
  scripts: ['config.js', 'cargo.js', 'orders.js', 'downmass.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when Earth turns down an order or a list.
  clues: [{ level: 'warn', text: /^stowage › (resupply|downmass) .+ rejected by Earth \(422\)/ }],

  seedStorage: {
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'cargo.lastOrder': JSON.stringify('R-30'),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.cargo.send', 'fn:station.cargo.encode'],
  referenceFixSize: 5,
  reference: {
    headline: 'The Principal fix was five tokens',
    where: 'cargo.js › station.cargo.send',
    diff: [
      { kind: '-', text: '      body: JSON.stringify(this.encode(data)),' },
      { kind: '+', text: '      body: this.encode(data),' },
    ],
    explanation:
      'encode already turns an order into JSON text, and send wrapped that text in JSON.stringify a second time, so Earth got one long string instead of an order, and answered 422. ' +
      'Every order and list Stowage sends goes through send, so dropping the extra JSON.stringify there gets the resupply order and the downmass list through at once. ' +
      'Calling fetch from one submitter instead leaves the other one still sending a string.',
  },

  healed: 'The resupply order is on its way.',
  prTitle: 'fix(cargo): send orders as JSON once',
  reviewOpener: 'Logistics can read the order, and the coffee filters are on the manifest.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Resupply R-31 says Rejected (422), and so does downmass D-12', sites: [] },
    { tool: 'Console', title: 'First clue', detail: 'stowage › resupply R-31 rejected by Earth (422): Expected an order object, got a string', sites: [] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'The Payload of POST /api/cargo/orders is one quoted string, with a backslash before every inner quote',
      sites: ['fn:station.orders.submit', 'fn:station.downmass.submit'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'send wraps encode’s JSON text in JSON.stringify again',
      sites: ['fn:station.cargo.send', 'fn:station.cargo.encode'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the resupply order, one way or the other.
  booted() {
    const state = resupplyCard()?.dataset.state;
    return state === 'accepted' || state === 'rejected';
  },

  symptomPresent() {
    return resupplyCard()?.dataset.state !== 'accepted';
  },

  hiddenTests: [
    {
      name: 'Resupply R-31 reaches Earth with its 3 lines',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('order')).some(
            (entry) => entry.id === 'R-31' && entry.data?.lines?.length === 3 && entry.data.lines.some((line: { item: string; qty: number }) => line.item === 'Coffee filters' && line.qty === 12),
          ),
        ),
    },
    {
      name: 'The downmass list reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('downmass')).some((entry) => entry.id === 'D-12' && entry.data?.lines?.length === 3)),
    },
    {
      name: 'A new order goes through',
      async run(ctx) {
        const id = ctx.uid('R');
        try {
          await station().orders.submit({ id, lines: [{ item: 'Tea', qty: 2 }] });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('order')).some((entry) => entry.id === id && entry.data?.lines?.[0]?.item === 'Tea');
      },
    },
  ],

  hints: [
    { text: 'Quack. What does Earth actually receive when Stowage sends the order?' },
    {
      text: 'Quack. Open the failing /api/cargo/orders request and look at its Payload.',
      show: { panel: 'network', request: '/api/cargo/orders' },
    },
    {
      text:
        'Quack. Let’s read it. The payload is one long string in quotes, with a backslash before every inner quote. ' +
        'Earth wanted an object, and answers 422: Expected an order object, got a string. ' +
        'The order was turned into JSON text, and then that text was turned into JSON again.',
      show: { panel: 'network', request: '/api/cargo/orders' },
    },
    {
      text: 'Quack. Find where Stowage turns an order into text. It happens in two places, one inside the other.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.encode' },
    },
    {
      text:
        'Quack. station.cargo.send in cargo.js wraps this.encode(data) in JSON.stringify, but encode already returns JSON text. ' +
        'The downmass list goes through send too.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.send' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 11:42:07', color: '#6FD3FF', text: 'Localhost, Mission Control. Your resupply order arrived as one long string. Logistics is confused.' },
    { afterMs: 4800, who: 'CMDR RUIZ 11:42:36', color: '#FF8A8A', text: 'IF THOSE COFFEE FILTERS DO NOT SHIP I AM WALKING TO EARTH', shout: true },
    { afterMs: 10400, who: 'kip 11:43:02', color: '#C3B1FF', text: 'i only made the order look nicer in the log. thats all i touched' },
  ],

  verify: {
    reference: {
      name: 'Send encode’s JSON text as it is',
      actions: [{ edit: 'cargo.js', find: 'body: JSON.stringify(this.encode(data))', replace: 'body: this.encode(data)' }],
      expect: 'clean',
      sites: ['fn:station.cargo.send'],
    },
    clean: [
      {
        name: 'Have encode return the object, so send stringifies it once',
        actions: [{ edit: 'cargo.js', find: 'return JSON.stringify({', replace: 'return ({' }],
        expect: 'clean',
        sites: ['fn:station.cargo.encode'],
      },
    ],
    tempting: {
      name: 'Post the resupply order with fetch, around send()',
      actions: [
        {
          edit: 'orders.js',
          find: 'await station.cargo.send(station.config.cargo.orders, order);',
          replace: "await fetch(station.config.cargo.orders, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: station.cargo.encode(order) });",
        },
      ],
      expect: 'mitigated',
      failed: ['The downmass list reaches Earth'],
    },
    heavy: {
      name: 'Post the order and the downmass list with fetch, around send()',
      actions: [
        {
          edit: 'orders.js',
          find: 'await station.cargo.send(station.config.cargo.orders, order);',
          replace: "await fetch(station.config.cargo.orders, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: station.cargo.encode(order) });",
        },
        {
          edit: 'downmass.js',
          find: 'await station.cargo.send(station.config.cargo.downmass, list);',
          replace: "await fetch(station.config.cargo.downmass, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: station.cargo.encode(list) });",
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.downmass.submit', 'fn:station.orders.submit'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
