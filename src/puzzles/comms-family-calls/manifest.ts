// Incident #145: Family calls to Earth are rejected as unauthorized.
// Cause: station.comms.authHeaders() builds the Authorization header as
// 'Bearer' + token, with no space, so Earth gets BearerEC-7f3a9c, can't find a
// token in it, and answers 401 invalid_request. The call bookings and the Earth
// news digest both take their headers from authHeaders.
// Principal fix: 'Bearer ' + token in authHeaders.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Ground Link books its calls one after another as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-family-calls',
  scripts: ['config.js', 'comms.js', 'calls.js', 'news.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5. Calls home are capped at one hour. The Commander has appealed.' },
  // Earth's 401s, as Chrome prints them: the bookings and the news digest.
  clues: [{ level: 'error', text: /status of 401 \(Unauthorized\)/ }],

  seedStorage: {
    'comms.auth': JSON.stringify({ token: 'EC-7f3a9c', expires: '2027-06-01' }),
    'comms.drafts': JSON.stringify([{ to: 'Earth', text: 'Happy birthday, Mom' }]),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.comms.authHeaders'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one space',
    where: 'comms.js › station.comms.authHeaders',
    diff: [
      { kind: '-', text: "    return { Authorization: 'Bearer' + token };" },
      { kind: '+', text: "    return { Authorization: 'Bearer ' + token };" },
    ],
    explanation:
      'A bearer token goes in the Authorization header as the word Bearer, a space, then the token. ' +
      'authHeaders glued the two together, so Earth got BearerEC-7f3a9c, found no token in it, and answered 401. ' +
      'The call bookings and the news digest both take their headers from authHeaders, so one space fixes both. ' +
      'Building the header again where calls are booked leaves the news digest unsigned.',
  },

  healed: 'Family calls are booking again.',
  prTitle: 'fix(comms): send a well-formed bearer token',
  reviewOpener: 'Calls are booking, and Kip’s mom got her birthday call.',
  trail: [
    { tool: 'Console', title: 'First clue', detail: 'Every call booking, and the news digest, comes back 401 (Unauthorized)', sites: [] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'The request carries Authorization: BearerEC-7f3a9c, and Earth answers invalid_request: Could not read a Bearer token',
      sites: ['fn:station.calls.book', 'fn:station.news.load'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'authHeaders glues Bearer and the token together with no space between them',
      sites: ['fn:station.comms.authHeaders'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const calls = [...document.querySelectorAll<HTMLElement>('#ground-link .call')];
    return calls.length >= 3 && calls.every((call) => call.dataset.callState !== 'booking');
  },

  symptomPresent() {
    const calls = [...document.querySelectorAll<HTMLElement>('#ground-link .call')];
    return calls.length < 3 || calls.some((call) => call.dataset.callState !== 'booked');
  },

  hiddenTests: [
    {
      name: 'The crew’s three calls are booked',
      run: (ctx) =>
        eventually(ctx, async () => {
          const booked = (await ctx.ground('call')).map((entry) => entry.id);
          return ['call-ruiz', 'call-osei', 'call-kip'].every((id) => booked.includes(id));
        }),
    },
    {
      name: 'Earth news loads',
      async run(ctx) {
        const id = ctx.uid('news');
        try {
          await station().news.load('/api/comms/news?probe=' + encodeURIComponent(id));
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('news')).some((entry) => entry.id === id);
      },
    },
    {
      name: 'A new call books',
      async run(ctx) {
        const id = ctx.uid('call');
        try {
          await station().calls.book({ id, crew: 'Eng. Toll', with: 'the ground team', slot: '15:20' });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('call')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says the calls are unauthorized. What is the station sending as its credentials?' },
    {
      text: 'Quack. Open Network, pick a failing /api/comms/calls request and look at its request headers.',
      show: { panel: 'network', request: '/api/comms/calls' },
    },
    {
      text:
        'Quack. Let’s read it. The Authorization header says BearerEC-7f3a9c. ' +
        'The standard format is the word Bearer, a space, then the token. ' +
        'Without the space Earth can’t find the token, so it answers 401 with invalid_request.',
      show: { panel: 'network', request: '/api/comms/calls' },
    },
    {
      text: 'Quack. Calls and the news digest both get their headers from one helper.',
      show: { panel: 'sources', file: 'comms.js' },
    },
    {
      text: 'Quack. station.comms.authHeaders in comms.js glues Bearer and the token together with no space between them.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.authHeaders' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:21:02', color: '#6FD3FF', text: 'Localhost, Mission Control. Your call bookings arrive unsigned. Check your credentials.' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:21:30', color: '#FF8A8A', text: 'MY SISTER HAS BEEN WAITING ON THE LINE FOR TWENTY MINUTES', shout: true },
    { afterMs: 10400, who: 'kip 14:21:58', color: '#C3B1FF', text: 'its my moms birthday. i finally sent the message. now i cant even call' },
  ],

  verify: {
    reference: {
      name: 'Put the space back between Bearer and the token',
      actions: [{ edit: 'comms.js', find: "'Bearer' + ", replace: "'Bearer ' + " }],
      expect: 'clean',
      sites: ['fn:station.comms.authHeaders'],
    },
    clean: [
      {
        name: 'Add the space as a string of its own',
        actions: [{ edit: 'comms.js', find: "'Bearer' + token", replace: "'Bearer' + ' ' + token" }],
        expect: 'clean',
        sites: ['fn:station.comms.authHeaders'],
      },
    ],
    tempting: {
      name: 'Build a well-formed header where calls are booked',
      actions: [
        {
          edit: 'calls.js',
          find: '...station.comms.authHeaders() },',
          replace: "Authorization: 'Bearer ' + station.config.comms.auth.token },",
        },
      ],
      expect: 'mitigated',
      failed: ['Earth news loads'],
    },
    heavy: {
      name: 'Build a well-formed header in the bookings and in the news digest',
      actions: [
        {
          edit: 'calls.js',
          find: '...station.comms.authHeaders() },',
          replace: "Authorization: 'Bearer ' + station.config.comms.auth.token },",
        },
        {
          edit: 'news.js',
          find: '{ headers: station.comms.authHeaders() }',
          replace: "{ headers: { Authorization: 'Bearer ' + station.config.comms.auth.token } }",
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.calls.book', 'fn:station.news.load'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
