// Incident #165: Earth rejects the manifest: "references 4 items, received 0".
// Cause: station.cargo.submitAll(items, manifest) sends the items with
// items.forEach(async (item) => { await this.post(…) }), then posts the manifest.
// forEach ignores the promises its callback returns, so the manifest goes out at
// once, while Earth is still storing the items (200 ms each), and Earth answers
// 409. The downmass manifest goes through submitAll too.
// Principal fix: a for...of loop that awaits each item. await Promise.all(items.map(…))
// is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Stowage sends both manifests as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The resupply manifest's card, as Stowage shows it. */
const resupplyCard = () => document.querySelector<HTMLElement>('#stowage .manifest[data-id="M-7"]');

const SUBMIT_ALL = [
  '    items.forEach(async (item) => {',
  "      await this.post('/api/cargo/items', item);",
  '    });',
].join('\n');

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-manifest',
  scripts: ['config.js', 'cargo.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when Earth turns down a manifest.
  clues: [{ level: 'warn', text: /^stowage › manifest [A-Z]-\d+ rejected by Earth \(409\)/ }],

  seedStorage: {
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'cargo.parcel': JSON.stringify({ label: 'Christmas parcel', from: 'Earth' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.cargo.submitAll'],
  referenceFixSize: 8,
  reference: {
    headline: 'The Principal fix was a loop that waits',
    where: 'cargo.js › station.cargo.submitAll',
    diff: [
      { kind: '-', text: '    items.forEach(async (item) => {' },
      { kind: '+', text: '    for (const item of items) {' },
      { kind: ' ', text: "      await this.post('/api/cargo/items', item);" },
      { kind: '-', text: '    });' },
      { kind: '+', text: '    }' },
    ],
    explanation:
      'forEach calls its callback for each item and ignores what it returns, so nothing waited for the item posts, and submitAll sent the manifest at once, while Earth was still storing the items. ' +
      'A for...of loop awaits each item before the next, so the manifest goes out once they’re all in. await Promise.all(items.map(…)) works too. ' +
      'The downmass manifest goes through submitAll as well. A delay before the resupply manifest only gets lucky, and only for the resupply.',
  },

  healed: 'The manifest and its items arrive in order.',
  prTitle: 'fix(cargo): wait for the items before the manifest',
  reviewOpener: 'The items arrive first and the manifest after, the way logistics likes it.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Manifest M-7 · 4 items says Rejected, though all four items say sent ✓', sites: [] },
    { tool: 'Console', title: 'First clue', detail: 'stowage › manifest M-7 rejected by Earth (409): Manifest M-7 references 4 items, received 0', sites: [] },
    {
      tool: 'Network',
      title: 'The race',
      detail: 'POST /api/cargo/manifests answers 409 and finishes before the four /api/cargo/items 200s',
      sites: ['fn:station.cargo.submitResupply', 'fn:station.cargo.submitDownmass'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'submitAll sends the items with forEach and an async callback, so nothing waits for them before the manifest goes',
      sites: ['fn:station.cargo.submitAll'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the resupply manifest, one way or the other.
  booted() {
    const state = resupplyCard()?.dataset.state;
    return state === 'sent' || state === 'rejected';
  },

  symptomPresent() {
    return resupplyCard()?.dataset.state !== 'sent';
  },

  hiddenTests: [
    {
      name: 'Manifest M-7 is accepted with its 4 items',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('manifest')).some((entry) => entry.id === 'M-7' && entry.data?.items?.length === 4)),
    },
    {
      name: 'Downmass manifest D-3 is accepted',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('manifest')).some((entry) => entry.id === 'D-3')),
    },
    {
      name: 'A new manifest waits for its items',
      async run(ctx) {
        const id = ctx.uid('M');
        // The tree is bulky, so Earth takes 1.5 s to store it: a manifest has to wait for it, not for a guess.
        const items = [
          { id: id + '-1', item: 'Tinsel', qty: 3, kg: 0.3 },
          { id: id + '-2', item: 'Christmas tree', qty: 1, kg: 24 },
        ];
        try {
          await station().cargo.submitAll(items, { id, ship: 'Mule C-11', items: items.map((item) => item.id) });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('manifest')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. The items reach Earth. Why is the manifest refused?' },
    {
      text: 'Quack. Open Network and compare when the /api/cargo/manifests request finished with the /api/cargo/items requests.',
      show: { panel: 'network', request: '/api/cargo/manifests' },
    },
    {
      text:
        'Quack. Let’s read it. The manifest went out at the same moment as the four items, and Earth answers 409: Manifest M-7 references 4 items, received 0. ' +
        'The items were still on their way. The station didn’t wait for them.',
      show: { panel: 'network', request: '/api/cargo/manifests' },
    },
    {
      text: 'Quack. Find the function that sends the items and then the manifest. Look at how it waits.',
      show: { panel: 'sources', file: 'cargo.js' },
    },
    {
      text:
        'Quack. station.cargo.submitAll in cargo.js uses items.forEach with an async callback. forEach doesn’t wait for promises, ' +
        'so the await inside holds nothing up. Use a for...of loop, or await Promise.all.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.submitAll' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 09:12:40', color: '#6FD3FF', text: 'Localhost, Mission Control. Your manifest arrived before your cargo list. Logistics finds this philosophically troubling.' },
    { afterMs: 4800, who: 'ENG TOLL 09:13:07', color: '#9FB3D9', text: 'The items do arrive. A fraction of a second after the manifest.' },
    { afterMs: 10400, who: 'kip 09:13:31', color: '#C3B1FF', text: 'i made it faster by not waiting for each item. merry christmas' },
  ],

  verify: {
    reference: {
      name: 'Send the items one at a time with for...of, then the manifest',
      actions: [
        {
          edit: 'cargo.js',
          find: SUBMIT_ALL,
          replace: ['    for (const item of items) {', "      await this.post('/api/cargo/items', item);", '    }'].join('\n'),
        },
      ],
      expect: 'clean',
      sites: ['fn:station.cargo.submitAll'],
    },
    clean: [
      {
        name: 'Send the items together and await Promise.all',
        actions: [{ edit: 'cargo.js', find: SUBMIT_ALL, replace: "    await Promise.all(items.map((item) => this.post('/api/cargo/items', item)));" }],
        expect: 'clean',
        sites: ['fn:station.cargo.submitAll'],
      },
    ],
    tempting: {
      name: 'Wait a second, then send the resupply manifest again',
      actions: [
        {
          edit: 'cargo.js',
          find: [
            '    const { items, manifest } = station.config.cargo.resupply;',
            '    try {',
            '      await this.submitAll(items, manifest);',
            '    } catch (error) {',
            "      console.warn('stowage › manifest ' + error.message);",
            '    }',
          ].join('\n'),
          replace: [
            '    const { items, manifest } = station.config.cargo.resupply;',
            '    try {',
            '      await this.submitAll(items, manifest);',
            '    } catch (error) {',
            '      // Earth was still storing the items. Give it a second, then send the manifest again.',
            '      await new Promise((resolve) => setTimeout(resolve, 1000));',
            "      await this.post('/api/cargo/manifests', manifest);",
            '    }',
          ].join('\n'),
        },
      ],
      expect: 'mitigated',
      failed: ['A new manifest waits for its items', 'Downmass manifest D-3 is accepted'],
    },
    heavy: {
      name: 'Retry the manifest on 409 until Earth takes it',
      actions: [
        {
          edit: 'cargo.js',
          find: "    await this.post('/api/cargo/manifests', manifest);\n  },",
          replace: [
            '    // Earth may still be storing the items: try the manifest again until it takes it.',
            '    for (let tries = 1; ; tries++) {',
            '      try {',
            "        await this.post('/api/cargo/manifests', manifest);",
            '        return;',
            '      } catch (error) {',
            '        if (error.status !== 409 || tries === 20) throw error;',
            '        await new Promise((resolve) => setTimeout(resolve, 250));',
            '      }',
            '    }',
            '  },',
          ].join('\n'),
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.cargo.submitAll'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
