// Incident #144: The coffee machine says the Commander is over his ration.
// Cause: station.water.withinRation in rations.js returns used + cup < limit, so a
// cup that lands exactly on the limit counts as over. The Commander is at 1750 of
// 2000 ml, so his 250 ml coffee is refused and the dispenser locks. Dr. Osei's EVA
// hydration plan asks the same rule whether Toll (1500 used) may have his last
// 500 ml, gets no, and the flight surgeon on Earth turns the plan down.
// Principal fix: <= in withinRation (1 token).
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Reclaim pours and sends the EVA plan once Earth's count is in. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The dispenser's state: 'starting' until the queue is served, then 'ready' or 'locked'. */
const dispenserState = () => document.querySelector<HTMLElement>('#reclaim .dispenser')?.dataset.state ?? '';

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-coffee',
  scripts: ['config.js', 'reclaim.js', 'rations.js', 'hydration.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    // The dispenser says why it refused a cup.
    { level: 'warn', text: /^reclaim › refused \w+ for \w+: ration \d+ ml, would be \d+ ml$/ },
    // The flight surgeon turns the EVA hydration plan down with a 409.
    { level: 'warn', text: /^reclaim › EVA hydration plan rejected by Earth \(409\): / },
    // Reclaim also warns if Earth has no count for today, or turns a cup down.
    { level: 'warn', text: /^reclaim › (no water use from Earth|dispenser rejected by Earth) \(\d+\)/ },
  ],

  seedStorage: {
    'water.rations': JSON.stringify({ RUIZ: 2000, OSEI: 2000, TOLL: 2000, KIP: 2000 }),
    'water.cups': JSON.stringify({ coffee: 250, tea: 300 }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.water.withinRation'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one token',
    where: 'rations.js › station.water.withinRation',
    diff: [
      { kind: '-', text: '  return used + cup < limit;' },
      { kind: '+', text: '  return used + cup <= limit;' },
    ],
    explanation:
      'withinRation asked whether used + cup was less than the limit, so a cup that lands exactly on it counted as over: ' +
      'the Commander’s 1750 + 250 of 2000 ml, and Toll’s last 500 ml before his spacewalk. ' +
      'Less than or equal lets the crew drink up to their ration, and it fixes the dispenser and Dr. Osei’s EVA plan at once, because both ask the same rule. ' +
      'Raising one ration in stored data only moves the line for one person.',
  },

  healed: 'The Commander has his coffee.',
  prTitle: 'fix(water): let the crew drink up to their ration',
  reviewOpener: 'The Commander has coffee, and the station is quieter for it.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Cmdr. Ruiz · Coffee 250 ml · Refused: daily ration exceeded (1750 + 250 of 2000 ml)', sites: [] },
    {
      tool: 'Console',
      title: 'First clue',
      detail: 'reclaim › refused coffee for RUIZ: ration 2000 ml, would be 2000 ml. Exactly the limit, not over it',
      sites: ['storage:water.rations'],
    },
    { tool: 'Network', title: 'The second user', detail: 'The EVA hydration plan gets a 409: Toll is under-hydrated for EVA: plan gives 0 of 500 ml', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'withinRation in rations.js uses less-than, so landing exactly on the limit counts as over',
      sites: ['fn:station.water.withinRation'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once the dispenser has served its queue (or stopped at a refused cup).
  booted() {
    return ['locked', 'ready'].includes(dispenserState());
  },

  // The dispenser locks on the Commander's coffee.
  symptomPresent() {
    return dispenserState() !== 'ready';
  },

  hiddenTests: [
    {
      name: 'The Commander’s coffee pours',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('dispense')).some((entry) => entry.id === 'CUP-0741' && entry.data?.crew === 'RUIZ' && entry.data?.ml === 250),
        ),
    },
    {
      name: 'Toll’s EVA hydration plan is approved',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('hydration')).some((entry) =>
            entry.data?.plan?.some((line: { crew: string; ml: number }) => line.crew === 'TOLL' && line.ml === 500),
          ),
        ),
    },
    {
      name: 'A cup that lands exactly on the limit pours',
      async run(ctx) {
        const id = ctx.uid('CUP');
        try {
          // Kip, at 1700 of his 2000 ml, asks for a 300 ml tea.
          await station().water.pour({ id, crew: 'KIP', drink: 'tea', ml: 300 }, 1700);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('dispense')).some((entry) => entry.id === id && entry.data?.crew === 'KIP' && entry.data?.ml === 300);
      },
    },
  ],

  hints: [
    { text: 'Quack. Has the Commander actually gone over his ration?' },
    { text: 'Quack. Read the refused line in the dispenser queue, then the warning in the Console.', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. The queue says 1750 + 250 of 2000 ml. That adds up to exactly 2000, the limit, ' +
        'and the dispenser still says ration exceeded. The Console says the same: ration 2000 ml, would be 2000 ml.',
      show: { panel: 'elements' },
    },
    {
      text: 'Quack. Being exactly at the limit should be allowed. Find the rule that decides who is within their ration.',
      show: { panel: 'sources', file: 'rations.js' },
    },
    {
      text:
        'Quack. station.water.withinRation in rations.js uses less-than, so landing exactly on the limit counts as over. ' +
        'Toll’s EVA plan goes through the same rule.',
      show: { panel: 'sources', file: 'rations.js', fn: 'station.water.withinRation' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 07:45:02', color: '#6FD3FF', text: 'Localhost, Mission Control. Flight surgeon flags Toll’s EVA hydration plan. Please advise.' },
    { afterMs: 4800, who: 'CMDR RUIZ 07:45:19', color: '#FF8A8A', text: 'THE MACHINE SAYS I HAVE HAD ENOUGH WATER. I HAVE NOT HAD ENOUGH COFFEE', shout: true },
    { afterMs: 10400, who: 'DR OSEI 07:45:47', color: '#7FE0D0', text: 'The Commander is exactly at his limit. Not over it. I checked twice.' },
  ],

  verify: {
    reference: {
      name: 'Let a cup land exactly on the limit',
      actions: [{ edit: 'rations.js', find: 'used + cup < limit', replace: 'used + cup <= limit' }],
      expect: 'clean',
      sites: ['fn:station.water.withinRation'],
    },
    tempting: {
      name: 'Raise the Commander’s ration',
      actions: [{ storage: 'water.rations', json: 'RUIZ', value: 2250 }],
      expect: 'mitigated',
      failed: ['A cup that lands exactly on the limit pours', 'Toll’s EVA hydration plan is approved'],
    },
    heavy: {
      name: 'Give the whole crew one extra millilitre',
      actions: [
        { storage: 'water.rations', json: 'RUIZ', value: 2001 },
        { storage: 'water.rations', json: 'OSEI', value: 2001 },
        { storage: 'water.rations', json: 'TOLL', value: 2001 },
        { storage: 'water.rations', json: 'KIP', value: 2001 },
      ],
      expect: 'fixed',
      sites: ['storage:water.rations'],
      reasons: [/side effects/, /^Fix is 4 tokens/],
    },
  },
};
