// Incident #191: The night cycle opens the scrubber bypass halfway.
// Cause: atmo.profiles stores the night profile as {"bypass":0,"fans":30}.
// station.atmo.setting(profile, key, fallback) returns profile[key] || fallback,
// and || treats 0 as missing, so 0 || 50 gives the day's 50. The valves open the
// bypass to 50 (Earth: 409), and the quiet-hours noise report, which reads the
// night profile through setting() too, reports the bypass open (409).
// Principal fix: ?? instead of || in setting.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the sensors first, then sets the valves and files the report. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-night-cycle',
  scripts: ['config.js', 'atmo.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. Quiet hours 22:00–06:00, enforced by Dr. Osei.' },
  clues: [
    { level: 'warn', text: /^atmo › valve setting rejected by ground \(409\)/ },
    { level: 'warn', text: /^atmo › quiet-hours report rejected by ground \(409\)/ },
  ],

  seedStorage: {
    // Toll's night profile: bypass valve shut, fans down to 30%.
    'atmo.profiles': JSON.stringify({ night: { bypass: 0, fans: 30 } }),
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2Max: 0.5 }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.setting'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one token',
    where: 'atmo.js › station.atmo.setting',
    diff: [
      { kind: '-', text: '    return profile[key] || fallback;' },
      { kind: '+', text: '    return profile[key] ?? fallback;' },
    ],
    explanation:
      '|| falls back whenever the left side is falsy, and 0 is falsy, so the night profile’s bypass 0 became the day’s 50. ' +
      '?? only falls back when the setting is missing, null or undefined, so 0 stays 0: a shut valve. ' +
      'The valves and the quiet-hours report both read the profile through setting, so both come right.',
  },

  healed: 'The bypass stays shut at night.',
  prTitle: 'fix(atmo): keep zero as a real setting',
  reviewOpener: 'Bypass shut, crew asleep, and Osei’s prescription of silence is filled.',
  trail: [
    { tool: 'Application', title: 'The setting', detail: 'atmo.profiles has the night profile at "bypass": 0', sites: ['storage:atmo.profiles'] },
    {
      tool: 'Network',
      title: 'The request',
      detail: 'POST /api/atmo/valves sends "bypass": 50, and Earth answers 409: Night profile says bypass 0; you opened it to 50',
      sites: ['fn:station.atmo.applyProfile', 'fn:station.atmo.quietHours'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'setting returns profile[key] || fallback, and || treats 0 as missing',
      sites: ['fn:station.atmo.setting'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the valve setting, so the card shows what Atmo set.
  booted() {
    return !!document.querySelector('#atmo .cycle[data-status="set"], #atmo .cycle[data-status="rejected"]');
  },

  // The night card shows the bypass open, at any whole percent above 0.
  symptomPresent() {
    return document.querySelector<HTMLElement>('#atmo .cycle')?.dataset.bypassShown !== '0';
  },

  hiddenTests: [
    {
      name: 'The bypass stays at 0 for the night',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('valves')).some((entry) => entry.data?.profile === 'night' && entry.data?.bypass === 0)),
    },
    {
      name: 'Quiet hours report the bypass shut',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('noise')).some((entry) => entry.data?.bypassOpen === false)),
    },
    {
      name: 'A real setting still applies',
      async run(ctx) {
        const id = ctx.uid('valves');
        try {
          // A profile that sets the bypass to 20 and leaves the fans to the default.
          await station().atmo.applyProfile(id, 'probe', { bypass: 20 });
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('valves')).some((entry) => entry.id === id && entry.data?.bypass === 20);
      },
    },
  ],

  hints: [
    { text: 'Quack. The night profile says bypass 0. Where does 50 come from?' },
    {
      text: 'Quack. Look at atmo.profiles in the Application panel, then at the failing /api/atmo/valves request.',
      show: { panel: 'application', key: 'atmo.profiles' },
    },
    {
      text:
        'Quack. Let’s read it. The stored night profile has "bypass": 0, and the valve request sends "bypass": 50. ' +
        'Earth answers 409: Night profile says bypass 0; you opened it to 50. So the 0 got swapped for a default somewhere.',
      show: { panel: 'network', request: '/api/atmo/valves' },
    },
    {
      text: 'Quack. Find the helper that reads a profile setting and fills in a default when one is missing.',
      show: { panel: 'sources', file: 'atmo.js' },
    },
    {
      text: 'Quack. station.atmo.setting in atmo.js uses ||, which treats 0 as missing. Use ??, which only falls back for null or undefined.',
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.setting' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 23:12:15', color: '#6FD3FF', text: 'Localhost, Mission Control. Your night profile says bypass zero. You opened it to fifty. Is someone cold?' },
    { afterMs: 4800, who: 'DR OSEI 23:12:41', color: '#7FE0D0', text: 'The crew cannot sleep. The bypass hisses. I would prescribe silence.' },
    { afterMs: 10400, who: 'ENG TOLL 23:13:06', color: '#9FB3D9', text: 'Bypass zero means closed. Zero is a number. It counts.' },
  ],

  verify: {
    reference: {
      name: 'Fall back only for missing settings, with ??',
      actions: [{ edit: 'atmo.js', find: 'return profile[key] || fallback;', replace: 'return profile[key] ?? fallback;' }],
      expect: 'clean',
      sites: ['fn:station.atmo.setting'],
    },
    tempting: {
      name: 'Store the night bypass as 0.001',
      actions: [{ storage: 'atmo.profiles', json: 'night.bypass', value: 0.001 }],
      expect: 'mitigated',
      failed: ['The bypass stays at 0 for the night', 'Quiet hours report the bypass shut'],
    },
    heavy: {
      name: 'Special-case the night profile in both callers',
      actions: [
        {
          edit: 'atmo.js',
          find: "const bypass = this.setting(profile, 'bypass', defaults.bypass);",
          replace: "const bypass = name === 'night' ? profile.bypass : this.setting(profile, 'bypass', defaults.bypass);",
        },
        { edit: 'atmo.js', find: "bypassOpen: this.setting(night, 'bypass', defaults.bypass) > 0,", replace: 'bypassOpen: night.bypass > 0,' },
      ],
      expect: 'fixed',
      sites: ['fn:station.atmo.applyProfile', 'fn:station.atmo.quietHours'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
