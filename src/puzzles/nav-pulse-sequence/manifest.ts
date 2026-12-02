// Incident #183: The debris dodge fires three empty pulses.
// Cause: station.helm.sequence(pulses) schedules each pulse with
// for (var i = 0; ...) this.after(i * 300, () => this.fire(pulses[i])). With var,
// every delayed callback shares one i, which is pulses.length by the time they
// run, so each fires pulses[3]: undefined, sent as {}. The dodge and the attitude
// hold both go through sequence.
// Principal fix: var → let.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the pulses go out 300 ms apart. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** Whether Earth fired each of these pulses, with its own thruster. */
const firedAll = (log: { id: string; data: any }[], pulses: [string, string][]) =>
  pulses.every(([id, thruster]) => log.some((entry) => entry.id === id && entry.data?.thruster === thruster));

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'nav-pulse-sequence',
  scripts: ['config.js', 'helm.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Helm', rootId: 'helm', comment: 'Helm v3. Dodging is just station-keeping with feelings.' },
  clues: [{ level: 'warn', text: /^helm › (debris dodge|attitude hold) failed: \d of \d pulses rejected \(422\): pulse needs a thruster and a duration/ }],

  seedStorage: {
    'helm.prefs': JSON.stringify({ units: 'metric', hud: 'amber' }),
    'helm.debris': JSON.stringify({ object: 'bolt, 1998', pass: '8 min' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.helm.sequence'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one word',
    where: 'helm.js › station.helm.sequence',
    diff: [
      { kind: '-', text: '    for (var i = 0; i < pulses.length; i++) {' },
      { kind: '+', text: '    for (let i = 0; i < pulses.length; i++) {' },
    ],
    explanation:
      'Each pulse fires later, from a timer, and looks up pulses[i] when it does. A var counter is one variable for the whole loop, and the loop has finished by then, ' +
      'so every pulse read pulses[3], which doesn’t exist, and Earth got {} three times. ' +
      'With let, each turn of the loop gets its own i. The dodge and the attitude hold both go through sequence, so one word fixes both.',
  },

  healed: 'The pulse sequence fires all three pulses.',
  prTitle: 'fix(nav): give each pulse its own loop variable',
  reviewOpener: 'Three real pulses, and the debris went by on the other side.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The dodge card reads Pulse 1 · — · rejected, three times over, and the attitude hold says Failed', sites: [] },
    {
      tool: 'Network',
      title: 'The evidence',
      detail: 'Every POST /api/nav/pulse sends {} and gets 422: pulse needs a thruster and a duration',
      sites: ['fn:station.helm.fire', 'fn:station.helm.dodge', 'fn:station.helm.hold'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'sequence declares its counter with var, so every delayed pulse reads i after the loop has ended: pulses[3], undefined',
      sites: ['fn:station.helm.sequence'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Helm’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Both manoeuvres have run, and Earth has answered every pulse.
  booted() {
    const dodge = document.querySelector<HTMLElement>('#helm .dodge-card')?.dataset.state;
    const hold = document.querySelector<HTMLElement>('#helm .hold-card')?.dataset.state;
    return (dodge === 'dodged' || dodge === 'failed') && (hold === 'holding' || hold === 'failed');
  },

  // The dodge hasn't gone through.
  symptomPresent() {
    return document.querySelector<HTMLElement>('#helm .dodge-card')?.dataset.state !== 'dodged';
  },

  hiddenTests: [
    {
      name: 'The dodge fires pulses P1, P2 and P3',
      run: (ctx) =>
        eventually(ctx, async () =>
          firedAll(await ctx.ground('pulse'), [
            ['P1', 'Q1'],
            ['P2', 'Q2'],
            ['P3', 'Q3'],
          ]),
        ),
    },
    {
      name: 'The attitude hold fires its two pulses',
      run: (ctx) =>
        eventually(ctx, async () =>
          firedAll(await ctx.ground('pulse'), [
            ['H1', 'R1'],
            ['H2', 'R3'],
          ]),
        ),
    },
    {
      name: 'A new sequence fires in order',
      async run(ctx) {
        const id = ctx.uid('S');
        try {
          await station().helm.sequence([
            { id: id + '-a', thruster: 'Q2', ms: 150 },
            { id: id + '-b', thruster: 'Q4', ms: 150 },
          ]);
        } catch {
          // the ground station's log decides, not the client
        }
        const log = await ctx.ground('pulse');
        const first = log.findIndex((entry) => entry.id === id + '-a' && entry.data?.thruster === 'Q2');
        const second = log.findIndex((entry) => entry.id === id + '-b' && entry.data?.thruster === 'Q4');
        return first >= 0 && second > first;
      },
    },
  ],

  hints: [
    { text: 'Quack. The sequence has three pulses. Why does each one fire with nothing in it?' },
    {
      text: 'Quack. Open a failing /api/nav/pulse request and look at its Payload.',
      show: { panel: 'network', request: '/api/nav/pulse' },
    },
    {
      text:
        'Quack. Let’s read it. The payload is {} every time, and Earth answers 422: pulse needs a thruster and a duration. ' +
        'So each callback looked up a pulse that doesn’t exist.',
      show: { panel: 'network', request: '/api/nav/pulse' },
    },
    {
      text: 'Quack. The pulses fire later, from setTimeout. By then the loop has finished. Look at how the loop counter is declared.',
      show: { panel: 'sources', file: 'helm.js' },
    },
    {
      text:
        'Quack. station.helm.sequence in helm.js declares the counter with var, so all three callbacks share one i, which is 3 by the time they run, ' +
        'and pulses[3] is undefined. Use let.',
      show: { panel: 'sources', file: 'helm.js', fn: 'station.helm.sequence' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 14:31:05',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. We count three thruster pulses with no thruster. Debris passes in eight minutes.',
    },
    { afterMs: 4800, who: 'ENG TOLL 14:31:32', color: '#9FB3D9', text: 'Three pulses scheduled. Three empty pulses fired. The schedule itself looks right.' },
    { afterMs: 10400, who: 'CMDR RUIZ 14:31:50', color: '#FF8A8A', text: 'DODGE. THE. DEBRIS', shout: true },
  ],

  verify: {
    reference: {
      name: 'Declare the loop counter with let',
      actions: [{ edit: 'helm.js', find: 'for (var i = 0;', replace: 'for (let i = 0;' }],
      expect: 'clean',
      sites: ['fn:station.helm.sequence'],
    },
    tempting: {
      name: 'Fire the dodge’s three pulses by hand',
      actions: [
        {
          edit: 'helm.js',
          find: 'return this.sequence(station.config.nav.dodge);',
          replace: 'const pulses = station.config.nav.dodge;\n    return Promise.all([this.fire(pulses[0]), this.fire(pulses[1]), this.fire(pulses[2])]);',
        },
      ],
      expect: 'mitigated',
      failed: ['A new sequence fires in order', 'The attitude hold fires its two pulses'],
    },
    heavy: {
      name: 'Rewrite the loop with forEach',
      actions: [
        {
          edit: 'helm.js',
          find: '    for (var i = 0; i < pulses.length; i++) {\n      answers.push(this.after(i * 300, () => this.fire(pulses[i])));\n    }',
          replace: '    pulses.forEach((pulse, i) => {\n      answers.push(this.after(i * 300, () => this.fire(pulse)));\n    });',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.helm.sequence'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
