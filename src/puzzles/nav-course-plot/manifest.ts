// Incident #167: Helm plots a course to the target the crew just cancelled.
// Cause: at boot the autopilot plots a course to L2-RELAY, then, with a debris
// warning on the board, straight on to SAFE-ORBIT. Earth takes 900 ms to plan the
// L2 transfer and 100 ms for the safe orbit, so the stale L2 plan lands last.
// station.helm.plot has a guard for this, if (plan.target && plan.target !== this.target),
// but Earth calls the field targetId: plan.target is undefined, and the guard never fires.
// Principal fix: plan.target → plan.targetId, twice, in that guard.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Helm arms the plan and files the report once both plans are in. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-course-plot',
  scripts: ['config.js', 'helm.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. In case of debris, the autopilot knows the way. Probably.' },
  clues: [{ level: 'warn', text: /^helm › (arming P-L2|debris report) rejected \(409\): Plan P-L2 is for L2-RELAY, but you're targeting SAFE-ORBIT/ }],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.autopilot': JSON.stringify({ debrisWatch: true }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.plot'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was one word, twice',
    where: 'helm.js › station.helm.plot',
    diff: [
      { kind: '-', text: '    if (plan.target && plan.target !== this.target) return;' },
      { kind: '+', text: '    if (plan.targetId && plan.targetId !== this.target) return;' },
    ],
    explanation:
      'The autopilot asked Earth for two courses within a millisecond, L2-RELAY first, then SAFE-ORBIT. The long transfer takes Earth 900 ms to plan and the safe orbit 100 ms, so the answers arrived in the wrong order. ' +
      'plot already had a guard to drop a plan for an old target, but it read plan.target, and Earth calls that field targetId. ' +
      'An undefined field is falsy, so the guard never fired. Read the right field, and the stale plan is dropped wherever it lands.',
  },

  healed: 'The course matches the target.',
  prTitle: 'fix(nav): ignore plans for an old target',
  reviewOpener: 'SAFE-ORBIT is the target and the plan, and the debris passes harmlessly.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The target is SAFE-ORBIT, but the plan is P-L2 to L2-RELAY, and Plan rejected', sites: [] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/nav/arm-plan answers 409: Plan P-L2 is for L2-RELAY, but you’re targeting SAFE-ORBIT',
      sites: ['fn:station.helm.arm', 'fn:station.helm.reportDebris'],
    },
    {
      tool: 'Network',
      title: 'The race',
      detail: 'Two GET /api/nav/plan requests: L2-RELAY took about 900 ms and SAFE-ORBIT about 100 ms, so the old plan landed last. Earth names the target targetId.',
      sites: ['fn:station.helm.engage'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'plot’s guard checks plan.target, which Earth never sends, so a stale plan always gets through',
      sites: ['fn:station.helm.plot'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Both plans are in, and Earth has answered the arming.
  booted() {
    const state = document.querySelector<HTMLElement>('#helm .plan-card')?.dataset.state;
    return state === 'armed' || state === 'rejected';
  },

  // Helm isn't flying an armed plan for the target it shows.
  symptomPresent() {
    const target = document.querySelector<HTMLElement>('#helm .target-card')?.dataset.target;
    const plan = document.querySelector<HTMLElement>('#helm .plan-card');
    return !target || !plan || plan.dataset.state !== 'armed' || plan.dataset.for !== target;
  },

  hiddenTests: [
    {
      name: 'The plan armed is SAFE-ORBIT’s',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('arm-plan')).some((entry) => entry.data?.planId === 'P-SAFE')),
    },
    {
      name: 'The debris report uses the safe orbit',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('debris')).some((entry) => entry.id === 'DEB-4471' && entry.data?.planId === 'P-SAFE')),
    },
    {
      name: 'A quick double retarget keeps the last one',
      async run(ctx) {
        const id = ctx.uid('ARM');
        try {
          const helm = station().helm;
          // Two retargets in a row: the long transfer first, then the photo pass.
          const courses = [helm.plot('L2-RELAY'), helm.plot('MOON-VIEW')];
          await ctx.wait(1200);
          await Promise.allSettled(courses);
          await helm.arm(id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('arm-plan')).some((entry) => entry.id === id && entry.data?.planId === 'P-MOON');
      },
    },
  ],

  hints: [
    { text: 'Quack. The target says SAFE-ORBIT. Why is the plan for L2-RELAY?' },
    {
      text: 'Quack. Open Network and compare the two /api/nav/plan requests: which target each asked for, and their Time column.',
      show: { panel: 'network', request: '/api/nav/plan' },
    },
    {
      text:
        'Quack. Let’s read it. The request for L2-RELAY went out first and took about 900 ms. The one for SAFE-ORBIT went out second and took about 100 ms. ' +
        'So the old answer arrived last, and Helm used it.',
      show: { panel: 'network', request: '/api/nav/plan' },
    },
    {
      text: 'Quack. Helm has a guard for exactly this: it ignores a plan that isn’t for the current target. Check the field it reads against the field in the Response.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.plot' },
    },
    {
      text: 'Quack. station.helm.plot in helm.js checks plan.target, but Earth calls the field targetId. plan.target is undefined, so the guard never fires.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.plot' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 06:48:52', color: '#6FD3FF', text: 'Localhost, Mission Control. You are targeting SAFE-ORBIT with a plan for L2-RELAY. Please don’t.' },
    {
      afterMs: 4800,
      who: 'ENG TOLL 06:49:20',
      color: '#9FB3D9',
      text: 'Autopilot retargeted twice in a second when the debris warning came in. The second answer came back first.',
    },
    { afterMs: 10400, who: 'CMDR RUIZ 06:49:41', color: '#FF8A8A', text: 'WHICH WAY ARE WE GOING', shout: true },
  ],

  verify: {
    reference: {
      name: 'Read targetId in plot’s guard',
      actions: [
        {
          edit: 'helm.js',
          find: 'if (plan.target && plan.target !== this.target) return;',
          replace: 'if (plan.targetId && plan.targetId !== this.target) return;',
        },
      ],
      expect: 'clean',
      sites: ['fn:station.helm.plot'],
    },
    tempting: {
      name: 'Plot the safe orbit again from the Console',
      actions: [{ console: "station.helm.plot('SAFE-ORBIT')" }],
      expect: 'mitigated',
      failed: ['A quick double retarget keeps the last one', 'The debris report uses the safe orbit', 'The plan armed is SAFE-ORBIT’s'],
    },
    heavy: {
      name: 'Rewrite plot to cancel the older request',
      actions: [
        {
          edit: 'helm.js',
          find: "    const response = await fetch(station.config.nav.plan + '?target=' + encodeURIComponent(target));",
          replace:
            '    // Only the newest request counts: cancel the one still on its way.\n' +
            '    if (this.inFlight) this.inFlight.abort();\n' +
            '    const controller = new AbortController();\n' +
            '    this.inFlight = controller;\n' +
            '    let response;\n' +
            '    try {\n' +
            "      response = await fetch(station.config.nav.plan + '?target=' + encodeURIComponent(target), { signal: controller.signal });\n" +
            '    } catch (error) {\n' +
            "      if (error.name === 'AbortError') return;\n" +
            '      throw error;\n' +
            '    }',
        },
        { edit: 'helm.js', find: 'if (plan.target && plan.target !== this.target) return;', replace: 'if (controller.signal.aborted) return;' },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.plot'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
