// Incident #162: Gridline has no eclipse schedule.
// Cause: Gridline keeps a copy of the eclipse schedule in power.eclipseCache, and
// Kip trimmed it to just its etag ("to save space"). station.power.eclipses() sends
// If-None-Match whenever there's an etag, so Earth answers 304 Not Modified ("use
// your copy"), and Gridline returns cache.body, which is undefined. No timeline, and
// Earth rejects the charge plan (422) for having no eclipses in it.
// Principal fix: if (cache.etag && cache.body) in eclipses. Deleting the trimmed
// key is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Gridline reads the grid first, then plans. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The schedule Earth serves as version "ecl-77". */
const ECLIPSES = [
  { id: 'E-212', starts: '14:58', ends: '15:34' },
  { id: 'E-213', starts: '16:30', ends: '17:06' },
  { id: 'E-214', starts: '18:02', ends: '18:38' },
];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'power-eclipse',
  scripts: ['config.js', 'power.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Gridline', rootId: 'gridline', comment: 'Gridline v2. Kip, the main bus is not a phone charger.' },
  clues: [
    { level: 'warn', text: /^gridline › eclipse schedule unavailable/ },
    { level: 'warn', text: /^gridline › charge plan rejected by ground \(422\)/ },
  ],

  seedStorage: {
    // What was left after Kip trimmed the cache "to save space": the etag, without the schedule it tags.
    'power.eclipseCache': JSON.stringify({ etag: '"ecl-77"' }),
    'power.prefs': JSON.stringify({ view: 'eclipses' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.power.eclipses', 'storage:power.eclipseCache'],
  referenceFixSize: 4,
  reference: {
    headline: 'The Principal fix was one more condition',
    where: 'power.js › station.power.eclipses',
    diff: [
      { kind: '-', text: "    if (cache.etag) headers['If-None-Match'] = cache.etag;" },
      { kind: '+', text: "    if (cache.etag && cache.body) headers['If-None-Match'] = cache.etag;" },
    ],
    explanation:
      'If-None-Match asks Earth whether the schedule has changed since the version you hold. 304 Not Modified means it hasn’t: use your copy. ' +
      'Kip trimmed power.eclipseCache down to its etag, so Gridline kept asking for a 304 and had no copy to use. ' +
      'Only revalidating when there’s a body to reuse copes with any half-cleared cache. Deleting the trimmed key works too. ' +
      'A complete cache is still revalidated, so Earth doesn’t send the whole schedule every time.',
  },

  healed: 'Gridline knows when the next eclipse is.',
  prTitle: 'fix(power): only revalidate a cache you have',
  reviewOpener: 'The batteries have a plan before dark, with time to spare.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/power/charge-plan → 422: charge plan needs the eclipse schedule',
      sites: ['fn:station.power.planCharge'],
    },
    { tool: 'Network', title: 'The request', detail: 'GET /api/power/eclipses is a 304 Not Modified, sent with If-None-Match: "ecl-77"', sites: [] },
    {
      tool: 'Application',
      title: 'The copy',
      detail: 'power.eclipseCache holds the etag and nothing else: Kip trimmed it',
      sites: ['storage:power.eclipseCache'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'eclipses sends If-None-Match whenever there’s an etag, even with no copy to fall back on',
      sites: ['fn:station.power.eclipses'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Gridline’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const timeline = document.querySelector<HTMLElement>('#gridline .timeline');
    return !!timeline && timeline.dataset.eclipses !== 'pending';
  },

  // The eclipse timeline is empty.
  symptomPresent() {
    const timeline = document.querySelector<HTMLElement>('#gridline .timeline');
    return !timeline || !(Number(timeline.dataset.eclipses) > 0);
  },

  hiddenTests: [
    {
      name: 'The eclipse schedule loads',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('sent')).length > 0),
    },
    {
      name: 'The charge plan reaches Earth with 3 eclipses',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('plan')).some((entry) => entry.data?.eclipses === 3)),
    },
    {
      name: 'A complete cache is still revalidated',
      async run(ctx) {
        const id = ctx.uid('charge');
        const sent = (await ctx.ground('sent')).length;
        try {
          await station().power.planCharge(id, { etag: '"ecl-77"', body: ECLIPSES });
        } catch {
          // the ground station's log decides, not the client
        }
        // Earth didn't have to send the schedule again (a 304), and the plan used the copy.
        const plans = await ctx.ground('plan');
        return (await ctx.ground('sent')).length === sent && plans.some((entry) => entry.id === id && entry.data?.eclipses === 3);
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says it sent the schedule. Where did it go?' },
    {
      text: 'Quack. Open /api/power/eclipses in Network. Look at its status and its request headers.',
      show: { panel: 'network', request: '/api/power/eclipses' },
    },
    {
      text:
        'Quack. Let’s read it. The request sends If-None-Match: "ecl-77", and Earth answers 304 Not Modified with an empty body. ' +
        '304 means: you already have this version, use your copy. So the station needs a cached copy to use.',
      show: { panel: 'network', request: '/api/power/eclipses' },
    },
    {
      text: 'Quack. Look at the station’s copy in the Application panel.',
      show: { panel: 'application', key: 'power.eclipseCache' },
    },
    {
      text:
        'Quack. power.eclipseCache has the etag but no body, so station.power.eclipses in power.js asks Earth for a 304 and has nothing to fall back on. ' +
        'Only send If-None-Match when there’s a body to reuse.',
      show: { panel: 'sources', file: 'power.js', fn: 'station.power.eclipses' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:18:09', color: '#6FD3FF', text: 'Localhost, Mission Control. Your charge plan arrived without an eclipse schedule. You have one. We sent it.' },
    { afterMs: 4800, who: 'kip 14:18:34', color: '#C3B1FF', text: 'the eclipse cache was huge so i trimmed it. kept the important part' },
    { afterMs: 10400, who: 'ENG TOLL 14:18:57', color: '#9FB3D9', text: 'Batteries go into eclipse in forty minutes. I would like a plan before then.' },
  ],

  verify: {
    reference: {
      name: 'Only revalidate when there’s a cached body to reuse',
      actions: [{ edit: 'power.js', find: 'if (cache.etag)', replace: 'if (cache.etag && cache.body)' }],
      expect: 'clean',
      sites: ['fn:station.power.eclipses'],
    },
    clean: [
      {
        name: 'Delete the trimmed cache',
        actions: [{ storage: 'power.eclipseCache', set: null }],
        expect: 'clean',
        sites: ['storage:power.eclipseCache'],
      },
    ],
    tempting: {
      name: 'Fetch the schedule in the Console and draw it',
      actions: [
        {
          console:
            "fetch('/api/power/eclipses').then((response) => response.json()).then((data) => { station.power.upcoming = data.eclipses; station.ui.render(); })",
        },
      ],
      expect: 'mitigated',
      failed: ['The charge plan reaches Earth with 3 eclipses', 'The eclipse schedule loads'],
    },
    heavy: {
      name: 'Clear all of localStorage',
      actions: [{ clearStorage: true }],
      expect: 'fixed',
      reasons: [/side effects/],
    },
  },
};
