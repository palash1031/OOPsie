// Incident #188: Sickbay's roster is empty.
// Cause: Earth's crew service moved to version 2. Its answers now wrap the list:
// { "data": { "crew": [...] }, "meta": { "version": 2 } }, with X-API-Version: 2.
// station.med.unwrap(body, key) still returns body[key], which is undefined at the
// top level, so the roster comes back empty, the muster lists nobody, and the
// medical schedule, read through the same helper, has nothing on it.
// Principal fix: return body.data[key] in station.med.unwrap.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Sickbay musters and acknowledges as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const ABOARD = ['RUIZ', 'OSEI', 'TOLL', 'KIP', 'LINDQVIST', 'YOU'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-roster',
  scripts: ['config.js', 'med.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › roster came back empty$/ },
    { level: 'warn', text: /^sickbay › muster rejected \(422\)/ },
  ],

  seedStorage: {
    'sickbay.units': JSON.stringify({ temp: 'C' }),
    'sickbay.view': JSON.stringify({ tab: 'roster' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.med.unwrap'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'med.js › station.med.unwrap',
    diff: [
      { kind: '-', text: '    return body[key];' },
      { kind: '+', text: '    return body.data[key];' },
    ],
    explanation:
      'Earth’s crew service moved to version 2 overnight. Every answer now puts its list inside data, next to a meta block, and says so in its X-API-Version header. ' +
      'unwrap still read the list from the top level, found nothing, and the roster, the muster and the schedule all came out empty. ' +
      'Reading one level down in unwrap fixes everything that goes through it. Patching each loader instead leaves the next one you forget still empty.',
  },

  healed: 'The roster is back.',
  prTitle: 'fix(med): read v2 responses from data',
  reviewOpener: 'Six crew on the roster. The Commander is relieved to exist.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/crew/muster sends "present": [] and gets a 422: Muster lists 0 of 6 crew',
      sites: ['fn:station.med.muster'],
    },
    {
      tool: 'Network',
      title: 'The answer',
      detail: 'GET /api/crew/roster nests the crew under data, and its x-api-version header says 2',
      sites: ['fn:station.med.loadRoster', 'fn:station.med.loadSchedule'],
    },
    { tool: 'Sources', title: 'Root cause', detail: 'unwrap reads body[key], where version 1 kept the list', sites: ['fn:station.med.unwrap'], principal: true },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Earth's roster is in, full or empty.
  booted() {
    return !!document.querySelector('#sickbay .crew-list[data-loaded]');
  },

  // Nobody on the roster.
  symptomPresent() {
    return !document.querySelector('#sickbay .crew-row');
  },

  hiddenTests: [
    {
      name: 'The muster lists all six crew',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('muster')).some((entry) => entry.id === 'muster-0116' && ABOARD.every((id) => entry.data?.present?.includes(id))),
        ),
    },
    {
      name: 'The next appointment is acknowledged',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('appointment-ack')).some((entry) => entry.id === 'apt-3')),
    },
    {
      name: 'A v2 response unwraps',
      async run(ctx) {
        const id = ctx.uid('muster');
        try {
          // A fresh roster from Earth with one more name on it, mustered under its own id.
          const crew = await station().med.loadRoster('/api/crew/roster?probe=' + encodeURIComponent(id));
          await station().med.muster(id, crew);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('muster')).some((entry) => entry.id === id && entry.data?.present?.length === 7 && entry.data.present.includes(id));
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth sends the roster every time. Why does Sickbay think nobody’s aboard?' },
    {
      text: 'Quack. Open /api/crew/roster in Network and look at the shape of its Response.',
      show: { panel: 'network', request: '/api/crew/roster' },
    },
    {
      text:
        'Quack. Let’s read it. The crew list is inside data: the Response has data, then crew, then the six names, ' +
        'and the x-api-version header says 2. Sickbay still reads crew from the top level, where there’s nothing.',
      show: { panel: 'network', request: '/api/crew/roster' },
    },
    {
      text: 'Quack. Find the helper Sickbay uses to pull a list out of Earth’s responses. The appointments use it too.',
      show: { panel: 'sources', file: 'med.js' },
    },
    {
      text: 'Quack. station.med.unwrap in med.js reads body[key]. In version 2 the list sits one level down, at body.data[key].',
      show: { panel: 'sources', file: 'med.js', fn: 'station.med.unwrap' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 09:44:20',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Your muster says nobody is aboard. Our records disagree, and so does the Commander.',
    },
    { afterMs: 4800, who: 'CMDR RUIZ 09:44:41', color: '#FF8A8A', text: 'I AM ABOARD. I AM VERY MUCH ABOARD', shout: true },
    {
      afterMs: 10400,
      who: 'DR OSEI 09:45:06',
      color: '#7FE0D0',
      text: 'Earth upgraded the crew service last night. They sent a changelog. Nobody read it, including me.',
    },
  ],

  verify: {
    reference: {
      name: 'Read the list from data',
      actions: [{ edit: 'med.js', find: 'return body[key];', replace: 'return body.data[key];' }],
      expect: 'clean',
      sites: ['fn:station.med.unwrap'],
    },
    tempting: {
      name: 'Read the crew from data where the roster loads',
      actions: [{ edit: 'med.js', find: "this.unwrap(await response.json(), 'crew')", replace: '(await response.json()).data.crew' }],
      expect: 'mitigated',
      failed: ['The next appointment is acknowledged'],
    },
    heavy: {
      name: 'Unwrap by hand in both loaders',
      actions: [
        { edit: 'med.js', find: "this.unwrap(await response.json(), 'crew')", replace: '(await response.json()).data.crew' },
        { edit: 'med.js', find: "this.unwrap(await response.json(), 'schedule')", replace: '(await response.json()).data.schedule' },
      ],
      expect: 'fixed',
      sites: ['fn:station.med.loadRoster', 'fn:station.med.loadSchedule'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
