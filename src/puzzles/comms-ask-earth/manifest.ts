// Incident #169: "Ask Earth" loses half of every question.
// Cause: station.comms.searchUrl(q) pastes the question into the URL as is:
// '/api/comms/search?q=' + q. In a URL, # starts the fragment, which is never
// sent, and & starts a new parameter (and + reads as a space). So Earth hears
// "Coffee " for "Coffee #1 supplier", and turns down "happy birthday mom & dad"
// for its unknown parameter ' dad'. The archive search uses searchUrl too.
// Principal fix: encodeURIComponent(q) in searchUrl.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Ground Link asks its searches as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Whether Earth heard this exact question since the deploy. */
const heard = (ctx: TestContext, q: string) => eventually(ctx, async () => (await ctx.ground('search')).some((entry) => entry.data?.q === q));

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-ask-earth',
  scripts: ['config.js', 'comms.js', 'ask.js', 'archive.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5. Ask Earth anything. Earth reserves the right to answer about coffee.' },
  clues: [
    // Ground Link warns when Earth has no answer, and when a search fails.
    { level: 'warn', text: /^comms › / },
    // Earth's 400 for the archive search, as Chrome prints it.
    { level: 'error', text: /status of 400 \(Bad Request\)/ },
  ],

  seedStorage: {
    'comms.searches': JSON.stringify(['Coffee #1 supplier']),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.comms.searchUrl'],
  referenceFixSize: 3,
  reference: {
    headline: 'The Principal fix was one encodeURIComponent',
    where: 'comms.js › station.comms.searchUrl',
    diff: [
      { kind: '-', text: "    return '/api/comms/search?q=' + q;" },
      { kind: '+', text: "    return '/api/comms/search?q=' + encodeURIComponent(q);" },
    ],
    explanation:
      'A question pasted into a URL as is stops being a question. # starts the fragment, which the browser never sends, so Earth heard “Coffee ”. ' +
      '& starts a new parameter, so Kip’s search had a stray one called “ dad”, and + reads as a space. ' +
      'encodeURIComponent turns each of them into a %-code Earth decodes back, for Ask Earth and the archive search at once. ' +
      'Replacing # by hand fixes the Commander’s question and nothing else.',
  },

  healed: 'Ask Earth answers again.',
  prTitle: 'fix(comms): encode the search query',
  reviewOpener: 'Earth heard the whole question, and the answer is a supplier in Lisbon.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'comms › Ask Earth: 0 results for "Coffee #1 supplier", and a 400 for the archive search', sites: [] },
    {
      tool: 'Network',
      title: 'The requests',
      detail:
        'The search URLs read ?q=Coffee%20#1%20supplier and ?q=happy%20birthday%20mom%20&%20dad. Earth heard only "Coffee ", ' +
        "and answers the other 400: Unknown parameter ' dad'",
      sites: ['fn:station.ask.submit', 'fn:station.archive.find'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'searchUrl pastes the question into the URL without encoding it',
      sites: ['fn:station.comms.searchUrl'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const questions = [...document.querySelectorAll<HTMLElement>('#ground-link .ask-earth .question')];
    const archive = document.querySelector<HTMLElement>('#ground-link .archive .question');
    return questions.length > 0 && questions.every((question) => question.dataset.state !== 'asking') && !!archive && archive.dataset.state !== 'searching';
  },

  // The Commander's question gets no answer from Earth.
  symptomPresent() {
    const questions = [...document.querySelectorAll<HTMLElement>('#ground-link .ask-earth .question')];
    return !questions.length || questions.some((question) => question.dataset.state !== 'answered' || question.dataset.results === '0');
  },

  hiddenTests: [
    {
      name: 'Ruiz’s question reaches Earth whole',
      run: (ctx) => heard(ctx, 'Coffee #1 supplier'),
    },
    {
      name: 'Kip’s archive search reaches Earth whole',
      run: (ctx) => heard(ctx, 'happy birthday mom & dad'),
    },
    {
      name: 'A question with a plus sign survives',
      async run(ctx) {
        const q = 'O2 + N2 = air? ' + ctx.uid('ref');
        try {
          await station().archive.find(q);
        } catch {
          // the ground station's log decides, not the client
        }
        return heard(ctx, q);
      },
    },
  ],

  hints: [
    { text: 'Quack. The Commander asked a whole question. How much of it reached Earth?' },
    {
      text: 'Quack. Open Network and read the Request URL of the /api/comms/search requests.',
      show: { panel: 'network', request: '/api/comms/search' },
    },
    {
      text:
        'Quack. Let’s read it. The Commander’s URL reads ?q=Coffee%20#1%20supplier, and the Response shows Earth heard only "q": "Coffee ". ' +
        "Kip’s URL has %20&%20dad in it, and Earth answers 400: Unknown parameter ' dad'. " +
        'In a URL, # starts the fragment, which is never sent, and & starts a new parameter, unless they’re encoded.',
      show: { panel: 'network', request: '/api/comms/search' },
    },
    {
      text: 'Quack. Find where Ground Link builds the search URL. The archive search uses it too.',
      show: { panel: 'sources', file: 'comms.js' },
    },
    {
      text: 'Quack. station.comms.searchUrl in comms.js pastes the query into the URL as is. Wrap it in encodeURIComponent.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.searchUrl' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 15:12:08', color: '#6FD3FF', text: "Localhost, Mission Control. We received a search for 'Coffee'. Just 'Coffee'. We have many answers." },
    { afterMs: 4800, who: 'CMDR RUIZ 15:12:37', color: '#FF8A8A', text: 'I ASKED ABOUT COFFEE NUMBER ONE. THE BEST ONE', shout: true },
    { afterMs: 10400, who: 'kip 15:13:01', color: '#C3B1FF', text: 'searching for mom & dad says unknown parameter. i dont have an unknown parameter i have parents' },
  ],

  verify: {
    reference: {
      name: 'Encode the question in searchUrl',
      actions: [{ edit: 'comms.js', find: "'/api/comms/search?q=' + q", replace: "'/api/comms/search?q=' + encodeURIComponent(q)" }],
      expect: 'clean',
      sites: ['fn:station.comms.searchUrl'],
    },
    tempting: {
      name: 'Encode the # in Ask Earth',
      actions: [
        {
          edit: 'ask.js',
          find: 'fetch(station.comms.searchUrl(q))',
          replace: "fetch(station.comms.searchUrl(q.replace('#', '%23')))",
        },
      ],
      expect: 'mitigated',
      failed: ['Kip’s archive search reaches Earth whole', 'A question with a plus sign survives'],
    },
    heavy: {
      name: 'Build the URL with URLSearchParams in Ask Earth and the archive',
      actions: [
        { edit: 'ask.js', find: 'fetch(station.comms.searchUrl(q))', replace: "fetch('/api/comms/search?' + new URLSearchParams({ q }))" },
        { edit: 'archive.js', find: 'fetch(station.comms.searchUrl(q))', replace: "fetch('/api/comms/search?' + new URLSearchParams({ q }))" },
      ],
      expect: 'fixed',
      sites: ['fn:station.archive.find', 'fn:station.ask.submit'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
