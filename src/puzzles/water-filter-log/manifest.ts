// Incident #160: Reclaim's filter panel is blank.
// Cause: water.filterLog in localStorage holds the text "undefined": an old tool
// stored JSON.stringify(undefined), and setItem turned it into a string.
// station.water.loadLog() does JSON.parse(stored || '[]'). The text is truthy, so
// JSON.parse('undefined') throws, and Reclaim stops halfway through booting: no
// filter panel, no sync to Earth, no next filter change.
// Principal fix: delete the key. Storing [] is also Clean. No code change needed.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Reclaim syncs and plans in parallel as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-filter-log',
  scripts: ['config.js', 'reclaim.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    { level: 'error', text: /"undefined" is not valid JSON/ },
    // Reclaim warns when Earth turns down its sync or its plan.
    { level: 'warn', text: /^reclaim › / },
  ],

  seedStorage: {
    // Left behind by the old filter tool: JSON.stringify(undefined), saved as text.
    'water.filterLog': 'undefined',
    'water.rations': JSON.stringify({ coffeePerDay: 4, poured: { RUIZ: 3, OSEI: 1, TOLL: 2, KIP: 4 } }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['storage:water.filterLog', 'fn:station.water.loadLog'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one deleted key',
    where: 'localStorage › water.filterLog',
    diff: [{ kind: '-', text: 'water.filterLog: undefined' }],
    explanation:
      'An old filter tool saved JSON.stringify(undefined), and localStorage kept it as the nine letters u-n-d-e-f-i-n-e-d. ' +
      'loadLog only falls back to an empty list when nothing is stored, so JSON.parse got that text, threw, and Reclaim stopped halfway through booting. ' +
      'Delete the key, or store [], and the log loads empty, syncs to Earth and takes new changes, with no code change at all.',
  },

  healed: 'The filter panel is back.',
  prTitle: 'fix(water): clear the corrupt filter log',
  reviewOpener: 'The filter log is back, and nobody had to touch the code.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'Uncaught SyntaxError: "undefined" is not valid JSON, thrown in loadLog', sites: ['fn:station.ui.mountFilters'] },
    {
      tool: 'Application',
      title: 'Root cause',
      detail: 'water.filterLog holds the text undefined, left behind by an old filter tool',
      sites: ['storage:water.filterLog'],
      principal: true,
    },
    { tool: 'Sources', title: 'Why it throws', detail: 'loadLog falls back to [] only when nothing is stored, and here something is', sites: ['fn:station.water.loadLog'] },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#reclaim .tanks .tank');
  },

  // The filter panel never draws, and the next filter change never appears.
  symptomPresent() {
    const card = document.querySelector<HTMLElement>('#reclaim .next-change');
    return !card || !card.dataset.filter;
  },

  hiddenTests: [
    {
      name: 'The filter log syncs to Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('filters')).length > 0),
    },
    {
      name: 'Filter change C-4 is acknowledged',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('schedule')).some((entry) => entry.id === 'C-4')),
    },
    {
      name: 'A new filter change is logged',
      async run(ctx) {
        const id = ctx.uid('change');
        try {
          await station().water.logChange({ id, filter: 'C-4', at: '2026-12-20', note: 'swapped early' });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('filters')).some((entry) => entry.data?.entries?.some((change: { id: string }) => change.id === id));
      },
    },
  ],

  hints: [
    { text: 'Quack. Reclaim stops halfway through starting up. What’s the first error it hits?' },
    { text: 'Quack. Read the red error in the Console and click its link.', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. Uncaught SyntaxError: "undefined" is not valid JSON. JSON.parse was handed the nine letters u-n-d-e-f-i-n-e-d, ' +
        'which aren’t JSON. The fallback to an empty list only applies when nothing is stored, and here something is.',
      show: { panel: 'sources', file: 'reclaim.js', fn: 'station.water.loadLog' },
    },
    {
      text: 'Quack. Where does that text come from? Look at what’s stored under water.filterLog.',
      show: { panel: 'application', key: 'water.filterLog' },
    },
    {
      text:
        'Quack. water.filterLog holds the text undefined, left behind by an old tool. ' +
        'Delete it, or store an empty list, and station.water.loadLog falls back as it should.',
      show: { panel: 'application', key: 'water.filterLog' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:10:02', color: '#6FD3FF', text: 'Localhost, Mission Control. We have not had a filter log from you since the update.' },
    { afterMs: 4800, who: 'ENG TOLL 14:10:31', color: '#9FB3D9', text: 'The old filter tool saved an empty log. Somehow.' },
    { afterMs: 10400, who: 'kip 14:10:55', color: '#C3B1FF', text: 'i ran the cleanup script on the filter log. it said done' },
  ],

  verify: {
    reference: {
      name: 'Delete the corrupt filter log',
      actions: [{ storage: 'water.filterLog', set: null }],
      expect: 'clean',
      sites: ['storage:water.filterLog'],
    },
    clean: [
      {
        name: 'Store an empty filter log',
        actions: [{ storage: 'water.filterLog', set: '[]' }],
        expect: 'clean',
        sites: ['storage:water.filterLog'],
      },
    ],
    tempting: {
      name: 'Catch the error where the panel draws',
      actions: [
        {
          edit: 'ui.js',
          find: '    const log = station.water.loadLog();',
          replace: '    let log = [];\n    try {\n      log = station.water.loadLog();\n    } catch (error) {}',
        },
      ],
      expect: 'mitigated',
      failed: ['The filter log syncs to Earth', 'A new filter change is logged'],
    },
    heavy: {
      name: 'Clear all of localStorage',
      actions: [{ clearStorage: true }],
      expect: 'fixed',
      reasons: [/side effects/, /^Fix is 4 tokens/],
    },
  },
};
