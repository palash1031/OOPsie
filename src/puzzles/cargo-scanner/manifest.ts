// Incident #173: The barcode scanner can't find any bin.
// Cause: the new SK-2 scanner puts BIN: in front of every code, four characters.
// station.cargo.parseBin(scan) returns scan.slice(3), which keeps the colon, so
// Stowage asks Earth for bin ":C-12". Lookups and restock scans both use parseBin.
// Principal fix: scan.slice(4).
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Stowage looks up its scans and sends the restock as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The scan log's entries, as Stowage shows them. */
const scanLog = () => [...document.querySelectorAll<HTMLElement>('#stowage .scan-log li')];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'cargo-scanner',
  scripts: ['config.js', 'cargo.js', 'restock.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Stowage', rootId: 'stowage', comment: 'Stowage v2. If it floats, it isn’t stowed.' },
  // Stowage warns when Earth can't find a scanned bin, or turns down a restock.
  clues: [
    { level: 'warn', text: /^stowage › scan BIN:\S+: bin lookup failed \(404\)/ },
    { level: 'warn', text: /^stowage › restock rejected by Earth \(422\)/ },
  ],

  seedStorage: {
    'cargo.scanner': JSON.stringify({ model: 'SK-2', prefix: 'BIN:' }),
    'cargo.prefs': JSON.stringify({ sort: 'bin' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.cargo.parseBin'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one digit',
    where: 'cargo.js › station.cargo.parseBin',
    diff: [
      { kind: '-', text: '    return scan.slice(3);' },
      { kind: '+', text: '    return scan.slice(4);' },
    ],
    explanation:
      'The new SK-2 scanner puts BIN: in front of every code: four characters, counting the colon. ' +
      'parseBin sliced from position 3, so the colon stayed, and Stowage asked Earth for bin :C-12, which doesn’t exist. ' +
      'Slicing from 4 drops the whole prefix. Lookups and restock scans both get their bin id from parseBin, so that one digit fixes both. ' +
      'Stripping the colon where each one uses the id leaves the next scan-reading feature broken.',
  },

  healed: 'The scanner finds bins again.',
  prTitle: 'fix(cargo): strip the whole BIN: prefix',
  reviewOpener: 'Every scan finds its bin, and the coffee filters are in C-12.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The scan log reads BIN:C-12 → not found and BIN:A-03 → not found, and the restock says Rejected (422)', sites: [] },
    { tool: 'Console', title: 'First clue', detail: "stowage › scan BIN:C-12: bin lookup failed (404): No bin ':C-12'", sites: [] },
    {
      tool: 'Network',
      title: 'The request',
      detail: "GET /api/cargo/bins/:C-12 → 404: No bin ':C-12'. A colon stays a colon in a URL path",
      sites: ['fn:station.cargo.lookup', 'fn:station.restock.scan'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'parseBin slices from position 3, which keeps the colon of BIN:',
      sites: ['fn:station.cargo.parseBin'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Stowage’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered both of the morning's scans, one way or the other.
  booted() {
    const scans = scanLog();
    return scans.length >= 2 && scans.every((scan) => scan.dataset.found !== 'pending');
  },

  symptomPresent() {
    const scans = scanLog();
    return !scans.length || scans.some((scan) => scan.dataset.found !== 'true');
  },

  hiddenTests: [
    {
      name: 'Scanned bins resolve',
      run: (ctx) =>
        eventually(ctx, async () => {
          const bins = (await ctx.ground('bin')).map((entry) => entry.id);
          return bins.includes('C-12') && bins.includes('A-03');
        }),
    },
    {
      name: 'Restock scans reach Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('restock')).some((entry) => entry.id === 'C-12' && entry.data?.qty === 12)),
    },
    {
      name: 'A new scan resolves',
      async run(ctx) {
        const ref = ctx.uid('scan');
        try {
          await station().cargo.scan('BIN:B-77', ref);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('bin')).some((entry) => entry.id === 'B-77' && entry.data?.scan === ref);
      },
    },
  ],

  hints: [
    { text: 'Quack. The scanner reads BIN:C-12. What does Stowage ask Earth for?' },
    {
      text: 'Quack. Open the failing request for bin C-12 and look at the end of its URL.',
      show: { panel: 'network', request: '/api/cargo/bins/:C-12' },
    },
    {
      text: "Quack. Let’s read it. The URL ends in /bins/:C-12, and Earth answers 404: No bin ':C-12'. Stowage kept one character too many.",
      show: { panel: 'network', request: '/api/cargo/bins/:C-12' },
    },
    {
      text: 'Quack. The prefix BIN: is four characters long. Find where Stowage cuts it off.',
      show: { panel: 'sources', file: 'cargo.js' },
    },
    {
      text: 'Quack. station.cargo.parseBin in cargo.js slices from position 3, which keeps the colon. Slice from 4. Restock scans use the same parser.',
      show: { panel: 'sources', file: 'cargo.js', fn: 'station.cargo.parseBin' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 10:04:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Happy New Year. We are getting lookups for bins that start with a colon.' },
    { afterMs: 4800, who: 'CMDR RUIZ 10:04:40', color: '#FF8A8A', text: 'WHERE ARE THE COFFEE FILTERS. THEY ARRIVED. I SAW THEM ARRIVE', shout: true },
    { afterMs: 10400, who: 'kip 10:05:03', color: '#C3B1FF', text: 'new year new scanner. it adds BIN: in front now. i updated the parser' },
  ],

  verify: {
    reference: {
      name: 'Slice off all four characters of BIN:',
      actions: [{ edit: 'cargo.js', find: 'scan.slice(3)', replace: 'scan.slice(4)' }],
      expect: 'clean',
      sites: ['fn:station.cargo.parseBin'],
    },
    tempting: {
      name: 'Strip the colon where the lookup builds its URL',
      actions: [{ edit: 'cargo.js', find: "station.config.cargo.bins + '/' + id +", replace: "station.config.cargo.bins + '/' + id.replace(':', '') +" }],
      expect: 'mitigated',
      failed: ['Restock scans reach Earth'],
    },
    heavy: {
      name: 'Strip the colon in the lookup and in the restock',
      actions: [
        { edit: 'cargo.js', find: "station.config.cargo.bins + '/' + id +", replace: "station.config.cargo.bins + '/' + id.replace(':', '') +" },
        { edit: 'restock.js', find: 'bin: station.cargo.parseBin(code),', replace: "bin: station.cargo.parseBin(code).replace(':', '')," },
      ],
      expect: 'fixed',
      sites: ['fn:station.cargo.lookup', 'fn:station.restock.scan'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
