// Incident #150: The CO₂ scrubbers are paused for maintenance nobody scheduled.
// Cause: Eng. Toll's maintenance tool saved its switch as off, and localStorage
// keeps text, so atmo.maintenance holds the five letters "false".
// station.atmo.inMaintenance() returns !!localStorage.getItem('atmo.maintenance'),
// and any text that isn't empty is truthy. So Atmo pauses the scrubbers for
// maintenance (Earth answers 409: no window is scheduled), and the telemetry,
// which asks inMaintenance() too, reports them paused.
// Principal fix: compare the stored text with 'true' in inMaintenance.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Atmo reads the air first, then tells Earth about the scrubbers and the telemetry. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'life-scrubbers-paused',
  scripts: ['config.js', 'atmo.js', 'telemetry.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Atmo', rootId: 'atmo', comment: 'Atmo v2. If you can read this, the air is still working.' },
  clues: [
    { level: 'warn', text: /^atmo › scrubber command rejected by ground \(409\)/ },
    { level: 'warn', text: /^atmo › telemetry rejected by ground \(409\)/ },
  ],

  seedStorage: {
    // Toll's maintenance tool keeps its switch here. He switched maintenance off this morning.
    'atmo.maintenance': 'false',
    'atmo.setpoints': JSON.stringify({ o2: 20.9, co2Max: 0.5 }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.atmo.inMaintenance'],
  referenceFixSize: 2,
  reference: {
    headline: 'The Principal fix was two tokens',
    where: 'atmo.js › station.atmo.inMaintenance',
    diff: [
      { kind: '-', text: "    return !!localStorage.getItem('atmo.maintenance');" },
      { kind: '+', text: "    return localStorage.getItem('atmo.maintenance') === 'true';" },
    ],
    explanation:
      'Eng. Toll’s maintenance tool saved the switch as off, but localStorage only keeps text, so off is the five letters false. ' +
      'inMaintenance turned that text into yes or no with !!, and any text that isn’t empty is true. ' +
      'Comparing it with \'true\' reads the switch the way Toll set it, and the scrubbers and the telemetry both ask there. ' +
      'Deleting the key works too, until his tool writes false again.',
  },

  healed: 'The scrubbers are running again.',
  prTitle: 'fix(atmo): read the maintenance switch as a boolean',
  reviewOpener: 'Scrubbers are back on, and the air tastes like air.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/atmo/scrubbers asks to pause for maintenance, and Earth answers 409: no maintenance window is scheduled',
      sites: ['fn:station.atmo.start', 'fn:station.telemetry.report'],
    },
    { tool: 'Application', title: 'The setting', detail: 'atmo.maintenance holds the text false: maintenance is off, as Toll says', sites: ['storage:atmo.maintenance'] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'inMaintenance applies !! to the stored text, and any text that isn’t empty is true',
      sites: ['fn:station.atmo.inMaintenance'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Atmo’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Earth has answered the scrubber command, so the card shows what Atmo decided.
  booted() {
    return !!document.querySelector('#atmo .scrubbers[data-ack="acknowledged"], #atmo .scrubbers[data-ack="rejected"]');
  },

  symptomPresent() {
    return document.querySelector<HTMLElement>('#atmo .scrubbers')?.dataset.state !== 'running';
  },

  hiddenTests: [
    {
      name: 'Earth sees the scrubbers start',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('scrubber')).some((entry) => entry.data?.action === 'start')),
    },
    {
      name: 'Telemetry reports the scrubbers running',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('telemetry')).some((entry) => entry.data?.scrubbers === 'running')),
    },
    {
      name: 'A fresh telemetry report says running',
      async run(ctx) {
        const id = ctx.uid('tm');
        try {
          await station().telemetry.report(id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('telemetry')).some((entry) => entry.id === id && entry.data?.scrubbers === 'running');
      },
    },
  ],

  hints: [
    { text: 'Quack. Toll says maintenance is off. Why does Atmo think it’s on?' },
    {
      text: 'Quack. Look at what the station stored about maintenance, in the Application panel.',
      show: { panel: 'application', key: 'atmo.maintenance' },
    },
    {
      text:
        'Quack. Let’s read it. atmo.maintenance holds false. localStorage only stores text, so that’s the five letters f-a-l-s-e, ' +
        'not the boolean false. Any text that isn’t empty counts as true in an if.',
      show: { panel: 'application', key: 'atmo.maintenance' },
    },
    {
      text: 'Quack. Find where Atmo reads that setting and turns it into yes or no. Telemetry asks the same place.',
      show: { panel: 'sources', file: 'atmo.js' },
    },
    {
      text: "Quack. station.atmo.inMaintenance in atmo.js applies !! to the stored text, so false becomes true. Compare the text with 'true' instead.",
      show: { panel: 'sources', file: 'atmo.js', fn: 'station.atmo.inMaintenance' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 14:06:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Your CO2 is climbing and your scrubbers report paused. Confirm maintenance?' },
    { afterMs: 4800, who: 'CMDR RUIZ 14:06:40', color: '#FF8A8A', text: 'NOBODY IS DOING MAINTENANCE. I CAN TASTE THE AIR', shout: true },
    { afterMs: 10400, who: 'ENG TOLL 14:07:05', color: '#9FB3D9', text: 'Maintenance mode is off. I checked the setting myself. It says false.' },
  ],

  verify: {
    reference: {
      name: 'Compare the stored switch with true in inMaintenance',
      actions: [
        { edit: 'atmo.js', find: "return !!localStorage.getItem('atmo.maintenance');", replace: "return localStorage.getItem('atmo.maintenance') === 'true';" },
      ],
      expect: 'clean',
      sites: ['fn:station.atmo.inMaintenance'],
    },
    tempting: {
      name: 'Skip the maintenance check where the scrubbers start',
      actions: [
        {
          edit: 'atmo.js',
          find: "const command = this.inMaintenance() ? { action: 'pause', reason: 'maintenance' } : { action: 'start' };",
          replace: "const command = { action: 'start' };",
        },
      ],
      expect: 'mitigated',
      failed: ['Telemetry reports the scrubbers running', 'A fresh telemetry report says running'],
    },
    heavy: {
      name: 'Delete the maintenance switch in Application',
      actions: [{ storage: 'atmo.maintenance', set: null }],
      expect: 'fixed',
      sites: ['storage:atmo.maintenance'],
      reasons: [/side effects/],
    },
  },
};
