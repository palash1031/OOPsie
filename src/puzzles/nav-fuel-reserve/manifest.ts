// Incident #159: Helm reports 4010 kg of fuel in a 500 kg tank.
// Cause: Earth's fuel books send decimals as strings ({ "reserve": "40", "transfer": 10 }),
// and station.helm.totalFuel returns data.reserve + data.transfer, which joins the
// text "40" and the number 10 into "4010". The fuel card, the burn plan and the
// daily fuel report all count fuel with totalFuel.
// Principal fix: Number(data.reserve) in totalFuel. +data.reserve is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Helm reads the fuel books first, then plans and reports. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-fuel-reserve',
  scripts: ['config.js', 'helm.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. Objects in the fuel gauge may be smaller than they appear.' },
  clues: [{ level: 'warn', text: /^helm › (burn plan B-81|fuel report) rejected \(422\): fuel 4010 kg exceeds tank capacity of 500 kg/ }],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.fuelUnits': 'kg',
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.totalFuel'],
  referenceFixSize: 3,
  reference: {
    headline: 'The Principal fix was three tokens',
    where: 'helm.js › station.helm.totalFuel',
    diff: [
      { kind: '-', text: '    return data.reserve + data.transfer;' },
      { kind: '+', text: '    return Number(data.reserve) + data.transfer;' },
    ],
    explanation:
      'Earth’s fuel books send decimals as strings, so the reserve arrives as the text "40". In JavaScript, text plus a number joins them as text: "40" + 10 is "4010". ' +
      'totalFuel is the one place Helm adds the two, and the card, the burn plan and the daily report all count fuel with it, so turning the reserve into a number there fixes all three. ' +
      '+data.reserve does the same in one token.',
  },

  healed: 'Fuel adds up again.',
  prTitle: 'fix(nav): add fuel as numbers',
  reviewOpener: 'Fifty kilograms, as advertised. The Commander is disappointed.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The fuel card reads On board: 4010 kg / 500 kg, Over capacity', sites: [] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/nav/plan sends "fuel": "4010", and Earth answers 422: fuel 4010 kg exceeds tank capacity of 500 kg',
      sites: ['fn:station.helm.planBurn', 'fn:station.helm.reportFuel', 'fn:station.ui.renderFuel'],
    },
    { tool: 'Network', title: 'The data', detail: 'GET /api/nav/fuel sends "reserve": "40" in quotes: text, not a number', sites: ['fn:station.helm.loadFuel'] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'totalFuel adds the text "40" to the number 10, and JavaScript joins them into "4010"',
      sites: ['fn:station.helm.totalFuel'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // The fuel books are in and Earth has answered the burn plan.
  booted() {
    const fuel = document.querySelector<HTMLElement>('#helm .fuel-card')?.dataset.state;
    const plan = document.querySelector<HTMLElement>('#helm .plan-card')?.dataset.state;
    return (fuel === 'over' || fuel === 'nominal') && (plan === 'accepted' || plan === 'rejected');
  },

  // The fuel on board doesn't fit in the tank.
  symptomPresent() {
    return document.querySelector<HTMLElement>('#helm .fuel-card')?.dataset.state !== 'nominal';
  },

  hiddenTests: [
    {
      name: 'The burn plan counts 50 kg',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('plan')).some((entry) => entry.id === 'B-81' && entry.data?.fuel === 50)),
    },
    {
      name: 'The daily fuel report says 50 kg',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('fuel-report')).some((entry) => entry.id === '2026-12-18' && entry.data?.total === 50)),
    },
    {
      name: 'A new transfer adds up',
      async run(ctx) {
        const id = ctx.uid('B');
        try {
          // Fresh books from Earth: 12 kg in reserve, sent as text, and a transfer of 3 kg.
          const books = await station().helm.loadFuel('/api/nav/fuel?probe=' + encodeURIComponent(id));
          await station().helm.planBurn(id, books);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('plan')).some((entry) => entry.id === id && entry.data?.fuel === 15);
      },
    },
  ],

  hints: [
    { text: 'Quack. 40 kg in reserve plus 10 kg transferred. How does Helm get 4010?' },
    {
      text: 'Quack. Open /api/nav/fuel in Network and look at the Response.',
      show: { panel: 'network', request: '/api/nav/fuel' },
    },
    {
      text:
        'Quack. Let’s read it. reserve is "40" in quotes, which makes it text, and transfer is 10, a number. ' +
        'In JavaScript, text plus a number glues them together: "40" + 10 is "4010".',
      show: { panel: 'network', request: '/api/nav/fuel' },
    },
    {
      text: 'Quack. Find where Helm adds the two together. The burn planner uses the same total.',
      show: { panel: 'sources', file: 'helm.js' },
    },
    {
      text: 'Quack. station.helm.totalFuel in helm.js adds data.reserve without turning it into a number first.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.totalFuel' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 06:41:22',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Your burn plan claims four thousand and ten kilograms of fuel. Your tank holds five hundred.',
    },
    { afterMs: 4800, who: 'CMDR RUIZ 06:41:49', color: '#FF8A8A', text: 'DID SOMEONE FIND FUEL', shout: true },
    { afterMs: 10400, who: 'kip 06:42:15', color: '#C3B1FF', text: "40 plus 10 is 50. i checked. on my calculator. not the station's" },
  ],

  verify: {
    reference: {
      name: 'Turn the reserve into a number in totalFuel',
      actions: [{ edit: 'helm.js', find: 'return data.reserve + data.transfer;', replace: 'return Number(data.reserve) + data.transfer;' }],
      expect: 'clean',
      sites: ['fn:station.helm.totalFuel'],
    },
    clean: [
      {
        name: 'Unary plus on the reserve',
        actions: [{ edit: 'helm.js', find: 'return data.reserve + data.transfer;', replace: 'return +data.reserve + data.transfer;' }],
        expect: 'clean',
        sites: ['fn:station.helm.totalFuel'],
      },
    ],
    tempting: {
      name: 'Convert where the card shows it',
      actions: [{ edit: 'ui.js', find: 'const total = station.helm.totalFuel(fuel);', replace: 'const total = Number(fuel.reserve) + fuel.transfer;' }],
      expect: 'mitigated',
      failed: ['A new transfer adds up', 'The burn plan counts 50 kg', 'The daily fuel report says 50 kg'],
    },
    heavy: {
      name: 'parseFloat every field as Helm loads the books',
      actions: [
        {
          edit: 'helm.js',
          find: 'reserve: data.reserve, transfer: data.transfer }',
          replace: 'reserve: parseFloat(data.reserve), transfer: parseFloat(data.transfer) }',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.loadFuel'],
      reasons: [/downstream/],
    },
  },
};
