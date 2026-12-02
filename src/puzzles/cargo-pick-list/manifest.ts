// Incident #185: The pick list can't find a single bin.
// Cause: Earth's picks carry their bin as binID, with a capital D. Logistics' docs
// say binId, and station.cargo.binOf(pick) returns pick.binId, which is undefined.
// So every lookup asks Earth for bin "undefined", and the route plan sends null
// for every stop. The lookups and the route plan both read binOf.
// Principal fix: return pick.binID in binOf.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Stowage finds the bins and plans the route as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The pick list's lines, as Stowage shows them. */
const pickLines = () => [...document.querySelectorAll<HTMLElement>('#stowage .picks li')];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-pick-list',
  scripts: ['config.js', 'cargo.js', 'route.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when Earth can't find a pick's bin, or turns down the route.
  clues: [
    { level: 'warn', text: /^stowage › pick .+: bin lookup failed \(404\)/ },
    { level: 'warn', text: /^stowage › route plan rejected by Earth \(422\)/ },
  ],

  seedStorage: {
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'cargo.docsVersion': JSON.stringify('2.3'),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.cargo.binOf'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one letter',
    where: 'cargo.js › station.cargo.binOf',
    diff: [
      { kind: '-', text: '    return pick.binId;' },
      { kind: '+', text: '    return pick.binID;' },
    ],
    explanation:
      'Earth’s pick list spells the field binID, with a capital D. Logistics’ docs say binId, and Stowage was written from the docs. ' +
      'JavaScript property names are case-sensitive, so pick.binId was undefined: the lookups asked Earth for bin undefined, and the route plan sent null for every stop. ' +
      'binOf is the one place Stowage reads a pick’s bin, so spelling it as Earth does fixes the lookups and the route together. ' +
      'Reading binID in the lookup alone leaves the route plan sending nulls.',
  },

  healed: 'Every pick has a bin.',
  prTitle: 'fix(cargo): read binID as Earth spells it',
  reviewOpener: 'Every pick has its bin, and the docs are getting a correction.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Coffee filters ×12 · Bin: undefined, and the same for Socks and Tea. The route plan says Rejected (422)', sites: [] },
    { tool: 'Network', title: 'First clue', detail: "GET /api/cargo/bins/undefined → 404: No bin 'undefined'", sites: [] },
    {
      tool: 'Network',
      title: 'The data',
      detail: 'The /api/cargo/picks Response spells each pick’s bin binID, with a capital D',
      sites: ['fn:station.cargo.lookupPick', 'fn:station.route.plan', 'fn:station.cargo.loadPicks'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'binOf reads pick.binId, as the docs spell it. Earth sends binID',
      sites: ['fn:station.cargo.binOf'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered every pick's bin lookup, one way or the other.
  booted() {
    const lines = pickLines();
    return lines.length >= 3 && lines.every((line) => line.dataset.found !== 'pending');
  },

  symptomPresent() {
    const lines = pickLines();
    return !lines.length || lines.some((line) => line.dataset.found !== 'true');
  },

  hiddenTests: [
    {
      name: 'Each pick’s bin resolves',
      run: (ctx) =>
        eventually(ctx, async () => {
          const bins = (await ctx.ground('bin')).map((entry) => entry.id);
          return ['C-12', 'F-09', 'G-02'].every((bin) => bins.includes(bin));
        }),
    },
    {
      name: 'The route plan reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('route')).some((entry) => entry.data?.stops?.join(' ') === 'C-12 F-09 G-02')),
    },
    {
      name: 'A new pick resolves',
      async run(ctx) {
        const ref = ctx.uid('pick');
        try {
          // A fresh pick list from Earth with one more pick in it, in bin B-77.
          const picks = await station().cargo.loadPicks('/api/cargo/picks?probe=' + encodeURIComponent(ref));
          await station().cargo.lookupPick(picks.find((pick: { item: string }) => pick.item === 'Probe'), ref);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('bin')).some((entry) => entry.id === 'B-77' && entry.data?.ref === ref);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth sent the picks with their bins. Where does undefined come from?' },
    {
      text: 'Quack. Open /api/cargo/picks in Network and look at one pick in its Response.',
      show: { panel: 'network', request: '/api/cargo/picks' },
    },
    {
      text:
        'Quack. Let’s read it. Each pick has binID, with a capital D. ' +
        'The failing request asks for /api/cargo/bins/undefined, so the station looked up a field Earth doesn’t send.',
      show: { panel: 'network', request: '/api/cargo/bins/undefined' },
    },
    {
      text: 'Quack. JavaScript property names are case-sensitive: binId and binID are two different fields. Find where Stowage reads a pick’s bin.',
      show: { panel: 'sources', file: 'cargo.js' },
    },
    {
      text: 'Quack. station.cargo.binOf in cargo.js reads pick.binId, but Earth sends binID. The route plan uses binOf too.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.binOf' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 13:20:08', color: '#6FD3FF', text: 'Localhost, Mission Control. You are asking for bin ‘undefined’. We don’t have one. We checked twice.' },
    { afterMs: 4800, who: 'kip 13:20:36', color: '#C3B1FF', text: 'the docs say binId. i copied it from the docs' },
    { afterMs: 10400, who: 'CMDR RUIZ 13:21:00', color: '#FF8A8A', text: 'THE FILTERS ARE IN A BIN. THE BIN HAS A NAME. IT IS NOT UNDEFINED', shout: true },
  ],

  verify: {
    reference: {
      name: 'Read binID, as Earth spells it',
      actions: [{ edit: 'cargo.js', find: 'return pick.binId;', replace: 'return pick.binID;' }],
      expect: 'clean',
      sites: ['fn:station.cargo.binOf'],
    },
    tempting: {
      name: 'Read binID in the lookup only',
      actions: [{ edit: 'cargo.js', find: 'const id = this.binOf(pick);', replace: 'const id = pick.binID;' }],
      expect: 'mitigated',
      failed: ['The route plan reaches Earth'],
    },
    heavy: {
      name: 'Rename binID to binId as the picks load',
      actions: [{ edit: 'cargo.js', find: '    return reply.picks;', replace: '    return reply.picks.map((pick) => ({ ...pick, binId: pick.binID }));' }],
      expect: 'fixed',
      sites: ['fn:station.cargo.loadPicks'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
