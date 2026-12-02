// Incident #143: Next burn is scheduled for 21 January 1970.
// Cause: Earth's new scheduler sends burn times in Unix seconds (1796266800), and
// station.helm.parseBurn passes them straight to new Date(), which wants
// milliseconds. Every part of Helm gets its Date from parseBurn: the card, the
// arming, and the window Helm shares with Mission Control's calendar.
// Principal fix: new Date(raw.at * 1000) in parseBurn. Normalizing at load is also Clean.
import type { PuzzleManifest } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** B-77, 03:00 UTC on 3 December 2026, as Earth means it. */
const B77_MS = 1796266800000;

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-burn-clock',
  scripts: ['config.js', 'helm.js', 'calendar.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. Do not let Kip near the thrusters.' },
  clues: [
    { level: 'warn', text: /^helm › arm rejected by ground \(409\)/ },
    { level: 'warn', text: /^helm › calendar rejected the burn window \(422\)/ },
  ],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.checklist': JSON.stringify(['Stow loose items', 'Strap in Kip']),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.parseBurn', 'fn:station.helm.load'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'helm.js › station.helm.parseBurn',
    diff: [
      { kind: '-', text: '    return { id: raw.id, kind: raw.kind, at: new Date(raw.at), dv: raw.dv };' },
      { kind: '+', text: '    return { id: raw.id, kind: raw.kind, at: new Date(raw.at * 1000), dv: raw.dv };' },
    ],
    explanation:
      "Earth's new scheduler sends burn times in Unix seconds, and new Date() counts milliseconds, so B-77 landed 20 days after 1 January 1970. " +
      'parseBurn is the one place Helm turns Earth’s number into a Date, so multiplying there fixes the card, the arming and Mission Control’s calendar at once. ' +
      'Patching each of those instead leaves the next one you forget still in 1970.',
  },

  healed: 'The burn clock is back in this century.',
  prTitle: "fix(nav): read Earth's burn times as seconds",
  reviewOpener: 'Burn’s armed for this decade, so Toll has stopped muttering about 1970.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The next burn reads 21 Jan 1970, overdue by 56 years', sites: [] },
    { tool: 'Console', title: 'First clue', detail: 'Earth rejects the arm with a 409: the burn is in the past', sites: [] },
    {
      tool: 'Network',
      title: 'The data',
      detail: 'The burn plan sends "at": 1796266800, ten digits: seconds, not milliseconds',
      sites: ['fn:station.ui.formatBurn', 'fn:station.helm.arm', 'fn:station.calendar.shareWindow'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'parseBurn hands Earth’s seconds to new Date(), which wants milliseconds',
      sites: ['fn:station.helm.parseBurn', 'fn:station.helm.load'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return !!document.querySelector('#helm .burn-card .burn-when')?.textContent;
  },

  symptomPresent() {
    const card = document.querySelector<HTMLElement>('#helm .burn-card');
    const when = card?.querySelector('.burn-when')?.textContent ?? '';
    return !card || card.dataset.arm !== 'armed' || !when || when.includes('1970');
  },

  hiddenTests: [
    {
      name: 'Burn B-77 is armed for 03:00 UTC on 3 December',
      async run(ctx) {
        return (await ctx.ground('arm')).some((entry) => entry.id === 'B-77' && entry.data?.at === B77_MS);
      },
    },
    {
      name: 'Mission Control’s calendar gets the burn window',
      async run(ctx) {
        // Helm shares the window as it arms; give a slow first sync a moment.
        for (let i = 0; i < 8; i++) {
          if ((await ctx.ground('window')).some((entry) => entry.id === 'B-77' && entry.data?.opens === new Date(B77_MS).toISOString())) return true;
          await ctx.wait(250);
        }
        return false;
      },
    },
    {
      name: 'A new burn arms on time',
      async run(ctx) {
        const id = ctx.uid('B');
        try {
          // A fresh plan from Earth with one more burn in it, at 04:00 UTC on 3 December.
          const plan = await station().helm.load('/api/nav/burns?probe=' + encodeURIComponent(id));
          await station().helm.arm(plan.burns.find((burn: { id: string }) => burn.id === id));
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('arm')).some((entry) => entry.id === id && entry.data?.at === 1796270400000);
      },
    },
  ],

  hints: [
    { text: 'Quack. When does Helm think the burn is, and where did it get that time?' },
    {
      text: 'Quack. Open Network and look at the Response from /api/nav/burns.',
      show: { panel: 'network', request: '/api/nav/burns' },
    },
    {
      text:
        'Quack. Let’s read it. The burn’s at is 1796266800, ten digits. JavaScript dates count milliseconds since 1970, ' +
        'so that number is only about 20 days after 1 January 1970. That’s why the card says 21 Jan 1970, ' +
        'and why Earth answers 409 that the burn is in the past.',
      show: { panel: 'network', request: '/api/nav/burns' },
    },
    {
      text: 'Quack. Ten digits is seconds, not milliseconds. Find the one place Helm turns Earth’s number into a Date.',
      show: { panel: 'sources', file: 'helm.js' },
    },
    {
      text:
        'Quack. station.helm.parseBurn in helm.js passes Earth’s seconds straight to new Date, which wants milliseconds. ' +
        'That one line feeds the card, the arming and Mission Control’s calendar.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.parseBurn' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:02:51', color: '#6FD3FF', text: 'Localhost, this is Mission Control. Your burn plan for B-77 bounced. Confirm burn time.' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:03:20', color: '#FF8A8A', text: 'WHY DOES MY BURN SAY NINETEEN SEVENTY', shout: true },
    { afterMs: 10400, who: 'ENG TOLL 14:03:44', color: '#9FB3D9', text: 'Earth moved the burns feed to their new scheduler on Monday. Nobody told Helm.' },
  ],

  verify: {
    reference: {
      name: 'Read the seconds as seconds in parseBurn',
      actions: [{ edit: 'helm.js', find: 'new Date(raw.at)', replace: 'new Date(raw.at * 1000)' }],
      expect: 'clean',
      sites: ['fn:station.helm.parseBurn'],
    },
    clean: [
      {
        name: 'Normalize the plan to milliseconds as Helm loads it',
        actions: [{ edit: 'helm.js', find: 'at: b.at,', replace: 'at: b.at * 1000,' }],
        expect: 'clean',
        sites: ['fn:station.helm.load'],
      },
    ],
    tempting: {
      name: 'Multiply where the time shows and where it arms',
      actions: [
        { edit: 'ui.js', find: 'const at = burn.at;', replace: 'const at = new Date(burn.at.getTime() * 1000);' },
        { edit: 'helm.js', find: 'at: burn.at.getTime() }', replace: 'at: burn.at.getTime() * 1000 }' },
      ],
      expect: 'mitigated',
      failed: ['Mission Control’s calendar gets the burn window'],
    },
    heavy: {
      name: 'Multiply in all three places that use the time',
      actions: [
        { edit: 'ui.js', find: 'const at = burn.at;', replace: 'const at = new Date(burn.at.getTime() * 1000);' },
        { edit: 'helm.js', find: 'at: burn.at.getTime() }', replace: 'at: burn.at.getTime() * 1000 }' },
        { edit: 'calendar.js', find: 'opens: burn.at.toISOString(),', replace: 'opens: new Date(burn.at.getTime() * 1000).toISOString(),' },
      ],
      expect: 'fixed',
      sites: ['fn:station.calendar.shareWindow', 'fn:station.helm.arm', 'fn:station.ui.formatBurn'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
