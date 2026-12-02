// Incident #190: Helm points the solar panels away from the Sun.
// Cause: Earth sends azimuths in degrees ("sunAzimuth": 150). station.helm.pointing(deg)
// does const a = deg; and returns { x: Math.cos(a), y: Math.sin(a) }, but Math.cos and
// Math.sin take radians: 150 radians points at about 314°, 164° off the Sun, so the arrays
// face away from it. The arrays and the antenna both get their vector from pointing, and
// station.helm.toRad is right there.
// Principal fix: const a = this.toRad(deg);. deg * Math.PI / 180 is also Clean.
import type { GroundEntry, PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Helm reads the bearings first, then turns the arrays and the antenna. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Whether a logged pointing is within 1° of an azimuth. */
const facing = (entry: GroundEntry, azimuth: number) => {
  const angle = (Math.atan2(entry.data?.y, entry.data?.x) * 180) / Math.PI;
  return Math.abs(((((angle - azimuth) % 360) + 540) % 360) - 180) <= 1;
};

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-attitude',
  scripts: ['config.js', 'helm.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. The Sun is the big bright one. Usually.' },
  clues: [
    { level: 'warn', text: /^helm › attitude rejected \(409\): Attitude points 164° off the Sun/ },
    { level: 'warn', text: /^helm › antenna rejected \(409\): Antenna points 169° off Earth/ },
  ],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.compass': JSON.stringify({ north: 'up' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.pointing'],
  referenceFixSize: 5,
  reference: {
    headline: 'The Principal fix was one helper call',
    where: 'helm.js › station.helm.pointing',
    diff: [
      { kind: '-', text: '    const a = deg;' },
      { kind: '+', text: '    const a = this.toRad(deg);' },
    ],
    explanation:
      'Earth sends azimuths in degrees, and Math.cos and Math.sin take radians. 150 radians is just short of 24 full turns, which ends near 314°, 164° off the Sun: the arrays faced away from it. ' +
      'pointing is the one place Helm turns an azimuth into a vector, and the arrays and the antenna both use it, ' +
      'so converting there with toRad, the helper sitting right above it, fixes both.',
  },

  healed: 'The attitude is right again.',
  prTitle: 'fix(nav): convert degrees to radians',
  reviewOpener: 'The panels face the Sun and the antenna faces Earth. Both are traditional.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The compass needle points away from the Sun marker: arrays at 314°, the Sun at 150°, 0% lit', sites: [] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/nav/attitude answers 409: Attitude points 164° off the Sun. The antenna gets a 409 too.',
      sites: ['fn:station.helm.alignArrays', 'fn:station.helm.pointAntenna'],
    },
    { tool: 'Network', title: 'The data', detail: 'GET /api/nav/sun sends "sunAzimuth": 150, in degrees', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'pointing hands degrees straight to Math.cos and Math.sin, which take radians, with toRad right above it',
      sites: ['fn:station.helm.pointing'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Earth has answered both the arrays and the antenna.
  booted() {
    const attitude = document.querySelector<HTMLElement>('#helm .attitude-card')?.dataset.state;
    const antenna = document.querySelector<HTMLElement>('#helm .antenna-card')?.dataset.state;
    return (attitude === 'aligned' || attitude === 'rejected') && (antenna === 'locked' || antenna === 'off');
  },

  // The arrays don't face the Sun.
  symptomPresent() {
    return document.querySelector<HTMLElement>('#helm .attitude-card')?.dataset.state !== 'aligned';
  },

  hiddenTests: [
    {
      name: 'The arrays point at the Sun',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('attitude')).some((entry) => entry.id === 'ARRAYS' && facing(entry, 150))),
    },
    {
      name: 'The antenna points at Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('antenna')).some((entry) => entry.id === 'HGA' && facing(entry, 240))),
    },
    {
      name: 'A quarter turn points straight up',
      async run(ctx) {
        const id = ctx.uid('TURN');
        try {
          await station().helm.alignArrays(90, id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('attitude')).some(
          (entry) => entry.id === id && Math.abs(entry.data?.x) < 0.01 && Math.abs(entry.data?.y - 1) < 0.01,
        );
      },
    },
  ],

  hints: [
    { text: 'Quack. Earth says the Sun is at 150 degrees. Where is Helm pointing?' },
    {
      text: 'Quack. Open the failing /api/nav/attitude request and read Earth’s answer, then check /api/nav/sun.',
      show: { panel: 'network', request: '/api/nav/attitude' },
    },
    {
      text:
        'Quack. Let’s read it. Earth sends sunAzimuth: 150, in degrees. The attitude request sends an x and a y that aren’t 150 degrees, ' +
        'and Earth answers 409: Attitude points 164° off the Sun. That’s almost straight away from it.',
      show: { panel: 'network', request: '/api/nav/attitude' },
    },
    {
      text: 'Quack. Math.sin and Math.cos take radians, not degrees. Helm already has a helper that converts.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.toRad' },
    },
    {
      text: 'Quack. station.helm.pointing in helm.js hands Earth’s degrees straight to Math.cos and Math.sin. Convert with this.toRad first. The antenna uses pointing too.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.pointing' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 10:05:52',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Your arrays are pointed at deep space. Deep space has no power for you.',
    },
    { afterMs: 4800, who: 'ENG TOLL 10:06:18', color: '#9FB3D9', text: 'Earth gives the Sun at 150 degrees. Helm turned us to something else entirely.' },
    { afterMs: 10400, who: 'CMDR RUIZ 10:06:40', color: '#FF8A8A', text: 'WHY IS IT DARK ON THE SUNNY SIDE', shout: true },
  ],

  verify: {
    reference: {
      name: 'Convert with toRad in pointing',
      actions: [{ edit: 'helm.js', find: 'const a = deg;', replace: 'const a = this.toRad(deg);' }],
      expect: 'clean',
      sites: ['fn:station.helm.pointing'],
    },
    clean: [
      {
        name: 'Convert by hand in pointing',
        actions: [{ edit: 'helm.js', find: 'const a = deg;', replace: 'const a = deg * Math.PI / 180;' }],
        expect: 'clean',
        sites: ['fn:station.helm.pointing'],
      },
    ],
    tempting: {
      name: 'Convert where the arrays turn',
      actions: [{ edit: 'helm.js', find: 'const dir = this.pointing(azimuth);', replace: 'const dir = this.pointing(this.toRad(azimuth));' }],
      expect: 'mitigated',
      failed: ['The antenna points at Earth'],
    },
    heavy: {
      name: 'Convert in both the arrays and the antenna',
      actions: [
        { edit: 'helm.js', find: 'const dir = this.pointing(azimuth);', replace: 'const dir = this.pointing(this.toRad(azimuth));' },
        { edit: 'helm.js', find: 'const dir = this.pointing(azimuthToEarth);', replace: 'const dir = this.pointing(this.toRad(azimuthToEarth));' },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.alignArrays', 'fn:station.helm.pointAntenna'],
      reasons: [/downstream/],
    },
  },
};
