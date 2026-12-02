// Incident #163: Dr. Osei's checkup has nobody in it.
// Cause: sickbay.checkup stores {"selected":[1,3]}, numbers, as Earth's roster
// numbers the crew. station.med.isSelected(id) is asked with a card's
// data-crew-id, which is always text, and does this.selected.includes(id).
// includes compares with ===, and "1" isn't 1, so no card is selected: not on
// screen, not in the checkup booking, not in the room report.
// Principal fix: includes(+id) in station.med.isSelected.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Sickbay books the checkup once Earth's roster is in. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

/** The same crew, by Earth's numeric ids, in any order. */
const sameCrew = (crew: unknown, want: number[]) => Array.isArray(crew) && JSON.stringify([...crew].sort()) === JSON.stringify([...want].sort());

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-checkup',
  scripts: ['config.js', 'med.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › checkup rejected \(422\)/ },
    { level: 'warn', text: /^sickbay › room report rejected \(409\)/ },
  ],

  seedStorage: {
    // Dr. Osei's picks, by Earth's ids: the Commander (1) and Toll (3).
    'sickbay.checkup': JSON.stringify({ selected: [1, 3], room: 'B' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.med.isSelected'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one plus sign',
    where: 'med.js › station.med.isSelected',
    diff: [
      { kind: '-', text: '    return this.selected.includes(id);' },
      { kind: '+', text: '    return this.selected.includes(+id);' },
    ],
    explanation:
      'HTML attributes are always text, so a card’s data-crew-id gives "1", while Dr. Osei’s picks are stored as Earth’s numbers, [1, 3]. ' +
      'includes compares with ===, and the text "1" is not the number 1, so isSelected said no to every card, and the checkup and the room report went out empty. ' +
      'Turning the card’s id into a number where it’s compared fixes all three. Storing the picks as text instead lights the cards, but the ids no longer match Earth’s.',
  },

  healed: 'The checkup has its crew.',
  prTitle: 'fix(med): compare crew ids as numbers',
  reviewOpener: 'The Commander and Toll are booked, which neither of them wanted.',
  trail: [
    {
      tool: 'Network',
      title: 'First clue',
      detail: 'POST /api/med/checkups sends "crew": [] and gets a 422: A checkup needs at least one crew member',
      sites: ['fn:station.med.checkupCrew', 'fn:station.med.book', 'fn:station.med.reportRoom'],
    },
    { tool: 'Elements', title: 'The cards', detail: 'data-crew-id="1" and data-crew-id="3": attributes, so the ids are text', sites: ['fn:station.ui.renderCards'] },
    {
      tool: 'Application',
      title: 'The picks',
      detail: 'sickbay.checkup holds "selected":[1,3]: numbers, as Earth’s roster sends them',
      sites: ['storage:sickbay.checkup'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'isSelected hands the card’s text id straight to includes, which compares with ===',
      sites: ['fn:station.med.isSelected'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // The crew cards are drawn and the flight surgeon has answered the booking.
  booted() {
    return !!document.querySelector('#sickbay .crew-card') && !!document.querySelector('#sickbay .booking:not([data-booking="pending"])');
  },

  // No crew card is picked for the checkup.
  symptomPresent() {
    return !document.querySelector('#sickbay .crew-card.selected');
  },

  hiddenTests: [
    {
      name: 'Ruiz and Toll are booked for a checkup',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('checkup')).some((entry) => entry.id === 'CK-1222' && sameCrew(entry.data?.crew, [1, 3]))),
    },
    {
      name: 'Sickbay tells Earth who’s in room B',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('room')).some((entry) => entry.id === 'B' && sameCrew(entry.data?.crew, [1, 3]))),
    },
    {
      name: 'Adding Kip to the checkup works',
      async run(ctx) {
        const id = ctx.uid('CK');
        try {
          await station().med.book(id, [4]);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('checkup')).some((entry) => entry.id === id && sameCrew(entry.data?.crew, [4]));
      },
    },
  ],

  hints: [
    { text: 'Quack. Osei picked two crew. Why does the checkup think she picked nobody?' },
    { text: 'Quack. Open Elements and look at the crew cards’ data-crew-id attributes.', show: { panel: 'elements' } },
    {
      text:
        'Quack. Let’s read it. The cards say data-crew-id="1" and data-crew-id="3", in quotes, because HTML attributes are always text. ' +
        'In Application, sickbay.checkup holds "selected":[1,3], bare numbers. includes compares with three equals signs, and the text "1" is not the number 1.',
      show: { panel: 'application', key: 'sickbay.checkup' },
    },
    {
      text: 'Quack. Find the function that asks whether a card is selected. The cards, the checkup and the room report all ask it.',
      show: { panel: 'sources', file: 'med.js' },
    },
    {
      text: 'Quack. station.med.isSelected in med.js passes the card’s text id straight to includes. Turn it into a number first.',
      show: { panel: 'sources', file: 'med.js', fn: 'station.med.isSelected' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 10:02:14', color: '#6FD3FF', text: 'Localhost, Mission Control. Flight surgeon received a checkup request for nobody.' },
    {
      afterMs: 4800,
      who: 'DR OSEI 10:02:41',
      color: '#7FE0D0',
      text: 'I selected the Commander and Toll. I am told I selected nobody. I have had better mornings.',
    },
    { afterMs: 10400, who: 'CMDR RUIZ 10:03:02', color: '#FF8A8A', text: 'I AM NOT NOBODY', shout: true },
  ],

  verify: {
    reference: {
      name: 'Turn the card’s id into a number before comparing',
      actions: [{ edit: 'med.js', find: 'this.selected.includes(id)', replace: 'this.selected.includes(+id)' }],
      expect: 'clean',
      sites: ['fn:station.med.isSelected'],
    },
    tempting: {
      name: 'Compare loosely where the cards are drawn',
      actions: [{ edit: 'ui.js', find: 'station.med.isSelected(card.dataset.crewId)', replace: 'station.med.selected.some((x) => x == card.dataset.crewId)' }],
      expect: 'mitigated',
      failed: ['Ruiz and Toll are booked for a checkup', 'Sickbay tells Earth who’s in room B'],
    },
    heavy: {
      name: 'Store the picks as text',
      actions: [{ storage: 'sickbay.checkup', json: 'selected', value: ['1', '3'] }],
      expect: 'fixed',
      sites: ['storage:sickbay.checkup'],
      reasons: [/side effects/],
    },
  },
};
