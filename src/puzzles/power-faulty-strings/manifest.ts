// Incident #189: Gridline leaves a faulty solar string live.
// Cause: station.power.isolate(strings) walks the list forward and splices out each
// faulty string. Splicing out B2 slides B3 into its index, and i++ steps straight
// past it, so B3, faulty, stays on the bus. Earth refuses the active list and the
// power budget (409s).
// Principal fix: { strings.splice(i, 1); i--; } in isolate. splice(i--, 1), or
// walking the list backwards, is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Gridline sends the active list, then the budget. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The same strings, in any order. */
const sameStrings = (list: unknown, expected: string[]) =>
  Array.isArray(list) && list.length === expected.length && expected.every((id) => list.includes(id));

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-faulty-strings',
  scripts: ['config.js', 'power.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [
    { level: 'warn', text: /^gridline › active strings rejected by ground \(409\)/ },
    { level: 'warn', text: /^gridline › power budget rejected by ground \(409\)/ },
  ],

  seedStorage: {
    'power.prefs': JSON.stringify({ view: 'arrays' }),
    'power.arrays': JSON.stringify({ A: { offset: 0 }, B: { offset: 0 } }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.isolate'],
  referenceFixSize: 5,
  reference: {
    headline: 'The Principal fix was one step back',
    where: 'power.js › station.power.isolate',
    diff: [
      { kind: '-', text: '      if (strings[i].fault) strings.splice(i, 1);' },
      { kind: '+', text: '      if (strings[i].fault) { strings.splice(i, 1); i--; }' },
    ],
    explanation:
      'splice closes the gap it makes: once B2 is out, B3 moves up into B2’s place. ' +
      'Then the loop’s i++ steps straight past it, so a fault right after another fault stays on the bus. ' +
      'Stepping i back after each splice, or walking the list from the end, looks at every string. ' +
      'The active list and the power budget both come from isolate, so both heal. Isolating twice only hides it: four faults in a row would still leave one live.',
  },

  healed: 'Every faulty string is isolated.',
  prTitle: 'fix(power): don’t skip the string after a removed one',
  reviewOpener: 'B2 and B3 are both off the bus, and the toast smell is fading.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Array B: B3 fault · LIVE ⚠, right after B2 fault · isolated', sites: ['fn:station.ui.renderStrings'] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/power/active still lists B3 → 409: String B3 is faulty and still connected',
      sites: ['fn:station.power.refresh'],
    },
    { tool: 'Network', title: 'The budget', detail: 'POST /api/power/budget counts B3 as well → 409', sites: ['fn:station.power.budget'] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'isolate splices B2 out while walking forward, so B3 slides into its index and i++ skips it',
      sites: ['fn:station.power.isolate'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#gridline .string');
  },

  // A faulty string is still live on the bus.
  symptomPresent() {
    return !document.querySelector('#gridline .string') || !!document.querySelector('#gridline .string[data-fault="true"][data-live="true"]');
  },

  hiddenTests: [
    {
      name: 'B2 and B3 are both isolated',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('active')).some((entry) => sameStrings(entry.data?.active, ['A1', 'A2', 'B1', 'B4']))),
    },
    {
      name: 'The budget counts only live strings',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('budget')).some((entry) => Math.abs(entry.data?.kw - 6.0) < 0.05)),
    },
    {
      name: 'Three faults in a row are all isolated',
      async run(ctx) {
        const id = ctx.uid('active');
        try {
          // A probe array from Earth, P1 to P5, with P2, P3 and P4 faulty.
          await station().power.refresh(id, '/api/power/strings?probe=' + encodeURIComponent(id));
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('active')).some((entry) => entry.id === id && sameStrings(entry.data?.active, ['P1', 'P5']));
      },
    },
  ],

  hints: [
    { text: 'Quack. B2 and B3 both faulted. Why does only B2 get isolated?' },
    {
      text: 'Quack. Open the failing /api/power/active request and compare its Payload with Earth’s answer.',
      show: { panel: 'network', request: '/api/power/active' },
    },
    {
      text:
        'Quack. Let’s read it. The payload still lists B3 among the active strings, and Earth answers 409: String B3 is faulty and still connected. ' +
        'B3 sits right after B2, the other faulty one.',
      show: { panel: 'network', request: '/api/power/active' },
    },
    {
      text: 'Quack. Find the loop that removes faulty strings. Think about what happens to the next item when you remove one while walking forward.',
      show: { panel: 'sources', file: 'power.js' },
    },
    {
      text:
        'Quack. station.power.isolate in power.js splices out B2, so B3 slides into its index, and then i++ skips past it. ' +
        'Step back after a splice, or walk the list backwards.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.isolate' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:13:07', color: '#6FD3FF', text: 'Localhost, Mission Control. String B3 is reporting a fault, and you still have it on the bus.' },
    { afterMs: 4800, who: 'ENG TOLL 14:13:35', color: '#9FB3D9', text: 'B2 and B3 both faulted at 14:10. Gridline isolated one of them. The first one.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:13:58', color: '#FF8A8A', text: 'WHY DOES THE POWER PANEL SMELL LIKE TOAST', shout: true },
  ],

  verify: {
    reference: {
      name: 'Step back after each splice',
      actions: [{ edit: 'power.js', find: 'strings.splice(i, 1);', replace: '{ strings.splice(i, 1); i--; }' }],
      expect: 'clean',
      sites: ['fn:station.power.isolate'],
    },
    clean: [
      {
        name: 'Splice at i, then step back, in one go',
        actions: [{ edit: 'power.js', find: 'strings.splice(i, 1);', replace: 'strings.splice(i--, 1);' }],
        expect: 'clean',
        sites: ['fn:station.power.isolate'],
      },
      {
        name: 'Walk the list from the end',
        actions: [{ edit: 'power.js', find: 'for (let i = 0; i < strings.length; i++)', replace: 'for (let i = strings.length - 1; i >= 0; i--)' }],
        expect: 'clean',
        sites: ['fn:station.power.isolate'],
      },
    ],
    tempting: {
      name: 'Draw every faulty string as isolated',
      actions: [
        {
          edit: 'ui.js',
          find: 'const live = power.active.some((a) => a.id === string.id);',
          replace: 'const live = !string.fault && power.active.some((a) => a.id === string.id);',
        },
      ],
      expect: 'mitigated',
      failed: ['B2 and B3 are both isolated', 'The budget counts only live strings', 'Three faults in a row are all isolated'],
    },
    heavy: {
      name: 'Isolate twice',
      actions: [
        {
          edit: 'power.js',
          find: 'this.active = this.isolate(reading.strings.slice());',
          replace: 'this.active = this.isolate(this.isolate(reading.strings.slice()));',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.power.refresh'],
      reasons: [/downstream/],
    },
  },
};
