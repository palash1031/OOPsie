// Incident #172: The sleep rota puts the Commander in every bunk.
// Cause: station.rota.reset() does this.slots = Array(6).fill({ crew: null }).
// fill puts the same object in all six slots, so when assign() writes each name
// into "its" bunk, it writes into all six, and the last name, the Commander's (he
// picks last), is the one left. The rota Earth gets and the night watch, which
// goes to whoever sleeps last, are built from the same slots.
// Principal fix: Array.from({ length: 6 }, () => ({ crew: null })) in reset.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Sickbay sends the rota and the watch as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The same names, each once, in any order. */
const sameCrew = (crew: unknown, want: string[]) => Array.isArray(crew) && JSON.stringify([...crew].sort()) === JSON.stringify([...want].sort());

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-sleep-rota',
  scripts: ['config.js', 'rota.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › rota rejected \(422\)/ },
    { level: 'warn', text: /^sickbay › night watch rejected \(409\)/ },
  ],

  seedStorage: {
    // The order the crew picked their bunks in. The Commander picks last.
    'sickbay.rota': JSON.stringify({ order: ['OSEI', 'TOLL', 'KIP', 'RUIZ'] }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.rota.reset'],
  referenceFixSize: 10,
  reference: {
    headline: 'The Principal fix was one new object per bunk',
    where: 'rota.js › station.rota.reset',
    diff: [
      { kind: '-', text: '    this.slots = Array(6).fill({ crew: null });' },
      { kind: '+', text: '    this.slots = Array.from({ length: 6 }, () => ({ crew: null }));' },
    ],
    explanation:
      'Array(6).fill(value) puts the very same value in all six places, and when that value is an object, all six bunks are one bunk. ' +
      'assign() wrote each crew member into "their" bunk, which was everyone’s bunk, so the last name written, the Commander’s, was in all six. ' +
      'Array.from calls its function once per slot, so each bunk gets its own object. That fixes the screen, the rota Earth gets and the night watch at once.',
  },

  healed: 'Everyone has their own bunk.',
  prTitle: 'fix(crew): one object per bunk',
  reviewOpener: 'One bunk each. The Commander is down to a reasonable number of beds.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Bunk 1 to bunk 6 all say Cmdr. Ruiz, and he has the night watch', sites: ['fn:station.ui.renderRota'] },
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/crew/rota answers 422: Cmdr. Ruiz assigned to 6 bunks; Dr. Osei, Eng. Toll and Kip unassigned',
      sites: ['fn:station.rota.assign', 'fn:station.rota.send', 'fn:station.rota.awake'],
    },
    { tool: 'Console', title: 'The bunks', detail: 'station.rota.slots[0] === station.rota.slots[1] is true: one object, six times', sites: [] },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'reset fills the six slots with one shared object, Array(6).fill({ crew: null })',
      sites: ['fn:station.rota.reset'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Six bunks drawn, and Earth has answered the rota.
  booted() {
    return document.querySelectorAll('#sickbay .bunk').length === 6 && !!document.querySelector('#sickbay .sent:not([data-sent="pending"])');
  },

  // Someone is in more than one bunk.
  symptomPresent() {
    const crew = [...document.querySelectorAll<HTMLElement>('#sickbay .bunk')].map((bunk) => bunk.dataset.crew).filter(Boolean);
    return !crew.length || new Set(crew).size !== crew.length;
  },

  hiddenTests: [
    {
      name: 'Earth gets a rota with one bunk each',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('rota')).some((entry) => entry.id === 'rota-1231' && sameCrew(entry.data?.crew, ['OSEI', 'TOLL', 'KIP', 'RUIZ']))),
    },
    {
      name: 'The night watch is Toll',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('watch')).some((entry) => entry.data?.awake === 'TOLL')),
    },
    {
      name: 'A new rota keeps names apart',
      async run(ctx) {
        const id = ctx.uid('rota');
        try {
          station().rota.reset();
          station().rota.assign(['A', 'B']);
          await station().rota.send(id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('rota')).some((entry) => entry.id === id && sameCrew(entry.data?.crew, ['A', 'B']));
      },
    },
  ],

  hints: [
    { text: 'Quack. Four people were assigned. Why does every bunk say Cmdr. Ruiz?' },
    { text: 'Quack. Ask the Console: station.rota.slots[0] === station.rota.slots[1].', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. The answer is true: bunk 1 and bunk 2 are the very same object. So writing a name into one writes it into all six, ' +
        'and the last name written, the Commander’s, wins.',
      show: { panel: 'console' },
    },
    { text: 'Quack. Find where the six bunks are created.', show: { panel: 'sources', file: 'rota.js' } },
    {
      text:
        'Quack. station.rota.reset in rota.js uses Array(6).fill with one object, so all six slots hold that same object. ' +
        'Make a new object for each slot, with Array.from.',
      show: { panel: 'sources', file: 'rota.js', fn: 'station.rota.reset' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 21:40:08',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Happy New Year’s Eve. Your sleep rota has the Commander in six bunks.',
    },
    { afterMs: 4800, who: 'CMDR RUIZ 21:40:31', color: '#FF8A8A', text: 'I DO NOT NEED SIX BUNKS. I NEED ONE BUNK AND SILENCE', shout: true },
    { afterMs: 10400, who: 'DR OSEI 21:40:55', color: '#7FE0D0', text: 'Medically, one person cannot sleep in six places. I have checked the literature.' },
  ],

  verify: {
    reference: {
      name: 'Give each bunk its own object',
      actions: [{ edit: 'rota.js', find: 'Array(6).fill({ crew: null })', replace: 'Array.from({ length: 6 }, () => ({ crew: null }))' }],
      expect: 'clean',
      sites: ['fn:station.rota.reset'],
    },
    tempting: {
      name: 'Draw the rota from the picking order',
      actions: [{ edit: 'ui.js', find: 'const who = slot.crew;', replace: 'const who = station.rota.order[i];' }],
      expect: 'mitigated',
      failed: ['Earth gets a rota with one bunk each', 'The night watch is Toll', 'A new rota keeps names apart'],
    },
    heavy: {
      name: 'Replace each bunk’s object as it’s assigned',
      actions: [{ edit: 'rota.js', find: 'this.slots[i].crew = name;', replace: 'this.slots[i] = { crew: name };' }],
      expect: 'fixed',
      sites: ['fn:station.rota.assign'],
      reasons: [/downstream/],
    },
  },
};
