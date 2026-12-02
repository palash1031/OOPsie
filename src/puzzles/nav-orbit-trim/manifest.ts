// Incident #151: A tiny orbit trim fires the thrusters at 50%.
// Cause: in station.helm.thrustFor, the fine case sets power = 5 with no break, so
// it falls through into the coarse case and ends at 50. Kip reordered the cases,
// and the fine case used to be the last one, where it didn't need a break. Both
// the crew's trim and station-keeping's nudge ask thrustFor('fine'), and Earth
// aborts both: fine mode tops out at 10%.
// Principal fix: add break; after power = 5;.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Helm reads the orbit first, then sends its firings one by one. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-orbit-trim',
  scripts: ['config.js', 'helm.js', 'keeping.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. Lids on all coffee before any burn, Commander.' },
  clues: [{ level: 'warn', text: /^helm › Earth aborted (TRIM-7|SK-31) \(422\): Thrust 50% exceeds the fine-mode limit of 10%/ }],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.trim': JSON.stringify({ deltaV: 0.05, mode: 'fine' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.thrustFor'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was one break',
    where: 'helm.js › station.helm.thrustFor',
    diff: [
      { kind: ' ', text: "      case 'fine':" },
      { kind: ' ', text: '        power = 5;' },
      { kind: '+', text: '        break;' },
      { kind: ' ', text: "      case 'coarse':" },
    ],
    explanation:
      'A switch case without a break carries on into the next case. The fine case set power to 5 and fell straight into coarse, which set it to 50. ' +
      'It used to be the last case, where it needed no break, until Kip moved it to the top. ' +
      'thrustFor is the one place Helm turns a mode into a power level, so one break fixes the trim and station-keeping at once.',
  },

  healed: 'Fine thrust is fine again.',
  prTitle: 'fix(nav): stop fine mode falling into coarse',
  reviewOpener: 'Trim burns are gentle again, and the Commander’s coffee stays in its cup.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The trim card reads Mode: fine · Power 50%, and Trim aborted by Earth', sites: [] },
    {
      tool: 'Network',
      title: 'The evidence',
      detail: 'POST /api/nav/thrust sends mode fine with power 50, and Earth answers 422: over the fine-mode limit of 10%',
      sites: ['fn:station.helm.trim', 'fn:station.keeping.nudge'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'thrustFor’s fine case sets 5 with no break, so it falls through into coarse and ends at 50',
      sites: ['fn:station.helm.thrustFor'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // The first answer from Earth is in: the trim card says fired or aborted.
  booted() {
    const state = document.querySelector<HTMLElement>('#helm .trim-card')?.dataset.state;
    return state === 'fired' || state === 'aborted';
  },

  // The trim isn't fired, or it fired harder than fine mode allows.
  symptomPresent() {
    const card = document.querySelector<HTMLElement>('#helm .trim-card');
    return !card || card.dataset.state !== 'fired' || !(Number(card.dataset.power) <= 10);
  },

  hiddenTests: [
    {
      name: 'The trim burn fires at 5%',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('burn')).some((entry) => entry.id === 'TRIM-7' && entry.data?.power === 5)),
    },
    {
      name: 'Station-keeping nudges at 5%',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('nudge')).some((entry) => entry.id === 'SK-31' && entry.data?.power === 5)),
    },
    {
      name: 'Coarse mode still fires at 50%',
      async run(ctx) {
        const id = ctx.uid('BURN');
        try {
          await station().helm.fire(id, 'coarse');
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('burn')).some((entry) => entry.id === id && entry.data?.mode === 'coarse' && entry.data?.power === 50);
      },
    },
  ],

  hints: [
    { text: 'Quack. Fine mode should be gentle. Where does the 50% come from?' },
    {
      text: 'Quack. Open the failing /api/nav/thrust request and compare its Payload with Earth’s answer.',
      show: { panel: 'network', request: '/api/nav/thrust' },
    },
    {
      text:
        'Quack. Let’s read it. The payload says mode fine, power 50. Earth answers 422: Thrust 50% exceeds the fine-mode limit of 10%. ' +
        'So Helm picked 50 for fine mode, the number that belongs to coarse.',
      show: { panel: 'network', request: '/api/nav/thrust' },
    },
    {
      text: 'Quack. Find where Helm turns a mode into a power level. Kip reordered something there.',
      show: { panel: 'sources', file: 'helm.js' },
    },
    {
      text: 'Quack. In station.helm.thrustFor in helm.js, the fine case sets 5 and has no break, so it falls through into the coarse case and ends at 50.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.thrustFor' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 09:12:41', color: '#6FD3FF', text: 'Localhost, Mission Control. Your trim burn requested 50 percent. Trim limit is 10. Aborting on our side.' },
    { afterMs: 4800, who: 'CMDR RUIZ 09:13:05', color: '#FF8A8A', text: 'MY COFFEE JUST HIT THE CEILING', shout: true },
    { afterMs: 10400, who: 'kip 09:13:27', color: '#C3B1FF', text: 'i sorted the thrust modes, gentlest first. didnt change a single number' },
  ],

  verify: {
    reference: {
      name: 'Add the missing break to the fine case',
      actions: [{ edit: 'helm.js', find: 'power = 5;', replace: 'power = 5;\n        break;' }],
      expect: 'clean',
      sites: ['fn:station.helm.thrustFor'],
    },
    tempting: {
      name: 'Hardcode 5% in the trim',
      actions: [{ edit: 'helm.js', find: 'const power = this.thrustFor(plan.mode);', replace: 'const power = 5;' }],
      expect: 'mitigated',
      failed: ['Station-keeping nudges at 5%'],
    },
    heavy: {
      name: 'Rewrite thrustFor as a lookup table',
      actions: [
        {
          edit: 'helm.js',
          find: "    let power = 0;\n    switch (mode) {\n      case 'fine':\n        power = 5;\n      case 'coarse':\n        power = 50;\n        break;\n    }\n    return power;",
          replace: '    const powerByMode = { fine: 5, coarse: 50 };\n    return mode in powerByMode ? powerByMode[mode] : 0;',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.thrustFor'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
