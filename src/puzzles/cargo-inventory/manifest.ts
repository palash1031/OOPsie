// Incident #181: Stowage's inventory is empty: Earth says "Gone".
// Cause: station.loadConfig() sets inventoryApi to '/api/v1/cargo', and Earth
// retired v1 overnight. Every v1 call answers 410 Gone, with Sunset and
// Link: </api/v2/cargo/…>; rel="successor-version" headers. v2 has the same shape.
// The inventory, the pick lists and stock updates all build their URLs from inventoryApi.
// Principal fix: '/api/v2/cargo' in loadConfig.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Stowage reads the inventory and the pick lists as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The inventory card, as Stowage shows it. */
const inventoryCard = () => document.querySelector<HTMLElement>('#stowage .inventory');

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-inventory',
  scripts: ['config.js', 'cargo.js', 'picks.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when the inventory or the pick lists don't load.
  clues: [{ level: 'warn', text: /^stowage › (inventory|pick lists) unavailable \(410\)/ }],

  seedStorage: {
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'cargo.filters': JSON.stringify({ show: 'all' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.loadConfig'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one version number',
    where: 'config.js › station.loadConfig',
    diff: [
      { kind: '-', text: "      inventoryApi: '/api/v1/cargo'," },
      { kind: '+', text: "      inventoryApi: '/api/v2/cargo'," },
    ],
    explanation:
      'Logistics retired inventory API v1 overnight. Every v1 call now answers 410 Gone, with a Sunset header saying when, and a Link header naming the v2 address that replaces it. ' +
      'v2 has the same shape, and every Stowage request builds its address from inventoryApi in loadConfig, so pointing that one base at v2 brings back the inventory, the pick lists and stock updates together. ' +
      'Hardcoding v2 where each request is made works too, but leaves the next feature on the retired base.',
  },

  healed: 'The inventory is back.',
  prTitle: 'fix(cargo): move to inventory API v2',
  reviewOpener: 'On v2 with every bin accounted for. Logistics thanks you for reading the memo, eventually.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The inventory reads 0 items, and the pick lists say Unavailable (410)', sites: [] },
    { tool: 'Console', title: 'First clue', detail: 'stowage › inventory unavailable (410): API v1 was retired on 2027-01-09. Use /api/v2/cargo.', sites: [] },
    {
      tool: 'Network',
      title: 'The answer',
      detail: 'GET /api/v1/cargo/items → 410 Gone, with a Sunset header and Link: </api/v2/cargo/items>; rel="successor-version"',
      sites: ['fn:station.cargo.loadItems', 'fn:station.picks.load', 'fn:station.cargo.updateStock'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'loadConfig still points inventoryApi at /api/v1/cargo',
      sites: ['fn:station.loadConfig'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the inventory read, one way or the other.
  booted() {
    const state = inventoryCard()?.dataset.state;
    return state === 'loaded' || state === 'failed';
  },

  symptomPresent() {
    return inventoryCard()?.dataset.state !== 'loaded';
  },

  hiddenTests: [
    {
      name: 'The inventory loads from v2',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('items')).length > 0),
    },
    {
      name: 'The pick lists load',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('picks')).length > 0),
    },
    {
      name: 'A stock update reaches Earth',
      async run(ctx) {
        const id = ctx.uid('stock');
        try {
          await station().cargo.updateStock({ id, bin: 'G-02', item: 'Tea', count: 39 });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('stock')).some((entry) => entry.id === id && entry.data?.count === 39);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth used to answer this. What changed on its side?' },
    {
      text: 'Quack. Open a failing /api/v1/cargo/items request and read its status and response headers.',
      show: { panel: 'network', request: '/api/v1/cargo/items' },
    },
    {
      text:
        'Quack. Let’s read it. 410 Gone means the address is retired for good, not just missing. ' +
        'The Sunset header says when, and the Link header names /api/v2/cargo/items as the successor version.',
      show: { panel: 'network', request: '/api/v1/cargo/items' },
    },
    {
      text: 'Quack. Every Stowage request starts from one base address. Find where it’s set.',
      show: { panel: 'sources', file: 'config.js' },
    },
    {
      text: 'Quack. station.loadConfig in config.js still points inventoryApi at /api/v1/cargo. Point it at v2. The pick lists use the same base.',
      show: { panel: 'sources', file: 'config.js', fn: 'station.loadConfig' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 08:31:05', color: '#6FD3FF', text: 'Localhost, Mission Control. Logistics retired the old inventory API last night. You should have had a memo.' },
    { afterMs: 4800, who: 'kip 08:31:33', color: '#C3B1FF', text: 'i got the memo. i thought it was about lunch' },
    { afterMs: 10400, who: 'CMDR RUIZ 08:31:58', color: '#FF8A8A', text: 'WHERE ARE MY COFFEE FILTERS. LITERALLY. WHERE', shout: true },
  ],

  verify: {
    reference: {
      name: 'Point inventoryApi at v2',
      actions: [{ edit: 'config.js', find: "'/api/v1/cargo'", replace: "'/api/v2/cargo'" }],
      expect: 'clean',
      sites: ['fn:station.loadConfig'],
    },
    tempting: {
      name: 'Hardcode the v2 URL where the inventory loads',
      actions: [{ edit: 'cargo.js', find: "fetch(station.config.cargo.inventoryApi + '/items')", replace: "fetch('/api/v2/cargo/items')" }],
      expect: 'mitigated',
      failed: ['A stock update reaches Earth', 'The pick lists load'],
    },
    heavy: {
      name: 'Hardcode the v2 URL in every request',
      actions: [
        { edit: 'cargo.js', find: "fetch(station.config.cargo.inventoryApi + '/items')", replace: "fetch('/api/v2/cargo/items')" },
        { edit: 'cargo.js', find: "fetch(station.config.cargo.inventoryApi + '/stock', {", replace: "fetch('/api/v2/cargo/stock', {" },
        { edit: 'picks.js', find: "fetch(station.config.cargo.inventoryApi + '/picks')", replace: "fetch('/api/v2/cargo/picks')" },
      ],
      expect: 'fixed',
      sites: ['fn:station.cargo.loadItems', 'fn:station.cargo.updateStock', 'fn:station.picks.load'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
