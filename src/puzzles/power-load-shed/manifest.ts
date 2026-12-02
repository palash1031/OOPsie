// Incident #147: Gridline is shedding Life Support to save power.
// Cause: station.power.isCritical(module) checks critical.indexOf(module) > 0, and
// Life Support is first on the critical list (['life', 'comms', 'nav']), at index 0.
// So Gridline's eclipse plan sheds it, and the eclipse breaker locks leave it out:
// Earth refuses the plan (422) and the locks (409).
// Principal fix: indexOf(module) >= 0 in isCritical. > -1 is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Gridline signs off its plan and its locks as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The same loads, in any order. */
const sameLoads = (list: unknown, expected: string[]) =>
  Array.isArray(list) && list.length === expected.length && expected.every((id) => list.includes(id));

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-load-shed',
  scripts: ['config.js', 'power.js', 'breakers.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [
    { level: 'warn', text: /^gridline › shed plan rejected by ground \(422\)/ },
    { level: 'warn', text: /^gridline › breaker locks rejected by ground \(409\)/ },
  ],

  seedStorage: {
    'power.prefs': JSON.stringify({ view: 'loads' }),
    'power.labels': JSON.stringify({ galley: 'Galley', lab: 'Lab' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.isCritical'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one equals sign',
    where: 'power.js › station.power.isCritical',
    diff: [
      { kind: '-', text: '    return station.config.power.critical.indexOf(module) > 0;' },
      { kind: '+', text: '    return station.config.power.critical.indexOf(module) >= 0;' },
    ],
    explanation:
      'indexOf gives an item’s position in the list, counting from 0, and −1 when it isn’t there. ' +
      'Life Support is first on the critical list, at position 0, so “greater than 0” said it wasn’t critical, and Gridline planned to shed it. ' +
      'isCritical decides both the shedding plan and the eclipse breaker locks, so fixing the comparison there fixes both. ' +
      'Skipping Life Support in the plan alone leaves its breaker unlocked.',
  },

  healed: 'Life Support has power again.',
  prTitle: 'fix(power): count the first critical load as critical',
  reviewOpener: 'Life Support kept its power through the eclipse. Everyone is still breathing.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The eclipse plan says Life Support · SHED', sites: [] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/power/shed asks to shed life, galley and lab. Earth answers 422: refusing to shed a critical load: life',
      sites: ['fn:station.power.plan', 'fn:station.breakers.lockCritical'],
    },
    {
      tool: 'Console',
      title: 'The experiment',
      detail: 'station.power.isCritical(\'life\') is false, while isCritical(\'comms\') is true',
      sites: ['fn:station.loadConfig'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'isCritical checks indexOf(module) > 0, and Life Support is at index 0',
      sites: ['fn:station.power.isCritical'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#gridline .load[data-load="life"]');
  },

  // The eclipse plan sheds Life Support.
  symptomPresent() {
    const row = document.querySelector<HTMLElement>('#gridline .load[data-load="life"]');
    return !row || row.dataset.state !== 'protected';
  },

  hiddenTests: [
    {
      name: 'Life Support keeps power through the eclipse',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('shed')).some((entry) => sameLoads(entry.data?.shed, ['galley', 'lab']))),
    },
    {
      name: 'Life Support’s breaker is locked for the eclipse',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('locks')).some((entry) => ['life', 'comms', 'nav'].every((id) => entry.data?.locks?.includes(id)))),
    },
    {
      name: 'A new shedding plan protects every critical load',
      async run(ctx) {
        const id = ctx.uid('plan');
        try {
          // A fresh grid from Earth, with one more load on it.
          const grid = await station().power.load('/api/power/state?probe=' + encodeURIComponent(id));
          await station().power.sendPlan(id, station().power.plan(grid.loads));
        } catch {
          // the ground station's log decides, not the client
        }
        // Earth logs only plans that keep every critical load on. This one must shed the new load too.
        return (await ctx.ground('shed')).some((entry) => entry.id === id && sameLoads(entry.data?.shed, ['galley', 'lab', id]));
      },
    },
  ],

  hints: [
    { text: 'Quack. Life Support is on the critical list. Why does Gridline think it isn’t?' },
    {
      text: 'Quack. Open the failing /api/power/shed request and read Earth’s answer.',
      show: { panel: 'network', request: '/api/power/shed' },
    },
    {
      text:
        'Quack. Let’s read it. The Payload is what Gridline sent, and it asks Earth to shed life, galley and lab. ' +
        'Earth answers 422, a refusal: refusing to shed a critical load: life. So Gridline itself decided Life Support isn’t critical.',
      show: { panel: 'network', request: '/api/power/shed' },
    },
    {
      text: 'Quack. Try it in the Console: station.power.isCritical(\'life\'), then station.power.isCritical(\'comms\'). One of them is wrong.',
      show: { panel: 'console' },
    },
    {
      text:
        'Quack. station.power.isCritical in power.js checks that indexOf is greater than 0. ' +
        'Life Support is first on the list, at index 0, so it never counts.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.isCritical' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:06:12', color: '#6FD3FF', text: 'Localhost, Mission Control. We see Life Support dropping off your bus. Confirm intent.' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:06:31', color: '#FF8A8A', text: 'WHO TURNED OFF THE AIR', shout: true },
    { afterMs: 10400, who: 'ENG TOLL 14:06:58', color: '#9FB3D9', text: 'Shedding order looks right on paper. Life Support is first on the critical list. First.' },
  ],

  verify: {
    reference: {
      name: 'Count index 0 as on the critical list',
      actions: [{ edit: 'power.js', find: 'indexOf(module) > 0', replace: 'indexOf(module) >= 0' }],
      expect: 'clean',
      sites: ['fn:station.power.isCritical'],
    },
    clean: [
      {
        name: 'Compare with -1, which indexOf gives for a load that isn’t on the list',
        actions: [{ edit: 'power.js', find: 'indexOf(module) > 0', replace: 'indexOf(module) > -1' }],
        expect: 'clean',
        sites: ['fn:station.power.isCritical'],
      },
    ],
    tempting: {
      name: 'Skip Life Support by name in the shedding plan',
      actions: [
        {
          edit: 'power.js',
          find: 'loads.filter((load) => !this.isCritical(load.id))',
          replace: "loads.filter((load) => load.id !== 'life' && !this.isCritical(load.id))",
        },
      ],
      expect: 'mitigated',
      failed: ['Life Support’s breaker is locked for the eclipse'],
    },
    heavy: {
      name: 'Put a blank entry first on the critical list',
      actions: [{ edit: 'config.js', find: "critical: ['life', 'comms', 'nav'],", replace: "critical: ['', 'life', 'comms', 'nav']," }],
      expect: 'fixed',
      sites: ['fn:station.loadConfig'],
      reasons: [/downstream/],
    },
  },
};
