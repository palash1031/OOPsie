// Incident #180: The vitals board lost three crew members.
// Cause: Dr. Osei's note on the Commander's card (sickbay.notes) ends with an
// HTML comment opener, "<!-- do not tell him I wrote this", as a private aside.
// station.ui.card(c) escapes the name but pastes c.note raw, and the board goes
// in through innerHTML. The browser opens a comment that never closes, and
// everything after it, the other three cards and their Acknowledge buttons, is
// inside it. The shift handoff to the flight surgeon is built from the same cards.
// Principal fix: escape(c.note) in station.ui.card.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: acknowledgements and the handoff land a moment after they're sent. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const CREW = ['RUIZ', 'OSEI', 'TOLL', 'KIP'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-vitals-board',
  scripts: ['config.js', 'med.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › rendered \d+ of \d+ crew cards$/ },
    { level: 'warn', text: /^sickbay › handoff rejected \(422\)/ },
  ],

  seedStorage: {
    // Dr. Osei's notes, by crew id. The aside at the end is for her eyes only.
    'sickbay.notes': JSON.stringify({ RUIZ: 'Skipped his recheck again <!-- do not tell him I wrote this' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.ui.card'],
  referenceFixSize: 3,
  reference: {
    headline: 'The Principal fix was escaping one note',
    where: 'ui.js › station.ui.card',
    diff: [
      { kind: '-', text: "        (c.note ? '<p class=\"note\">' + c.note + '</p>' : '') +" },
      { kind: '+', text: "        (c.note ? '<p class=\"note\">' + escape(c.note) + '</p>' : '') +" },
    ],
    explanation:
      'Dr. Osei ended her note on the Commander’s card with a private aside, starting with an HTML comment opener. ' +
      'The card escaped the name but pasted the note in raw, and the board goes in as HTML, so the browser opened a comment that never closed. ' +
      'Everything after it, three crew cards and their Acknowledge buttons, went into the comment, and so did the handoff built from the same cards. ' +
      'Escaping the note shows it as text, aside and all. Editing the note instead brings the cards back until the next note with an angle bracket in it.',
  },

  healed: 'Every crew card is back on the board.',
  prTitle: 'fix(med): escape notes on the vitals board',
  reviewOpener: 'Four cards, four acknowledgements, and Osei’s note is still private. Mostly.',
  trail: [
    { tool: 'Network', title: 'First clue', detail: 'POST /api/med/handoff answers 422: Handoff mentions 1 of 4 crew', sites: ['fn:station.med.handoff'] },
    {
      tool: 'Elements',
      title: 'The board',
      detail: 'The board ends right after the Commander’s note: no cards for Osei, Toll or Kip',
      sites: ['fn:station.ui.renderBoard', 'fn:station.med.load'],
    },
    { tool: 'Application', title: 'The note', detail: 'sickbay.notes: Osei’s note for the Commander ends with an HTML comment opener', sites: ['storage:sickbay.notes'] },
    { tool: 'Sources', title: 'Root cause', detail: 'card escapes the name but pastes c.note into the HTML raw', sites: ['fn:station.ui.card'], principal: true },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources, and its stored data in Application.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Earth's vitals are in and the board is drawn.
  booted() {
    return !!document.querySelector('#sickbay .board[data-shown]');
  },

  // Fewer than four crew cards on the board.
  symptomPresent() {
    return document.querySelectorAll('#sickbay .crew-card').length < 4;
  },

  hiddenTests: [
    {
      name: 'Every crew card can acknowledge vitals',
      async run(ctx) {
        for (const id of CREW) await ctx.tap('#sickbay .ack-btn[data-crew="' + id + '"]');
        return eventually(ctx, async () => {
          const acked = (await ctx.ground('ack')).map((entry) => entry.id);
          return CREW.every((id) => acked.includes(id));
        });
      },
    },
    {
      name: 'The handoff reaches Earth with all four crew',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('handoff')).some((entry) => entry.id === 'HO-0108' && entry.data?.crew === 4)),
    },
    {
      name: 'A note with markup can’t hide anyone',
      async run(ctx) {
        const id = ctx.uid('HO');
        try {
          // A note on the first card that opens a comment, as Osei's did.
          station().med.load({ RUIZ: 'Probe ' + id + ' <!-- this stays between us' });
          await station().med.handoff(id);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('handoff')).some((entry) => entry.id === id && entry.data?.crew === 4);
      },
    },
  ],

  hints: [
    { text: 'Quack. Ruiz’s card is there. Where did everyone after him go?' },
    {
      text: 'Quack. Look at Dr. Osei’s note for the Commander in the Application panel, under sickbay.notes.',
      show: { panel: 'application', key: 'sickbay.notes' },
    },
    {
      text:
        'Quack. Let’s read it. Osei’s note ends with an HTML comment opener: an angle bracket, an exclamation mark and two dashes. ' +
        'The board pastes notes in as HTML, so the browser treats everything after that as one long comment that never closes. ' +
        'In Elements, the board stops right after Ruiz’s note.',
      show: { panel: 'elements' },
    },
    {
      text: 'Quack. Names on the board are escaped before they go into the HTML. Find where the note goes in.',
      show: { panel: 'sources', file: 'ui.js' },
    },
    {
      text:
        'Quack. station.ui.card in ui.js escapes the name but pastes c.note in raw. Run it through escape too. ' +
        'The handoff to Earth is built from the same cards.',
      show: { panel: 'sources', file: 'ui.js', fn: 'station.ui.card' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 07:52:10',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Your handoff lists one crew member. Four of you were due vitals today.',
    },
    {
      afterMs: 4800,
      who: 'DR OSEI 07:52:38',
      color: '#7FE0D0',
      text: 'I added a private note to the Commander’s card. Private in the sense that he never reads it.',
    },
    { afterMs: 10400, who: 'CMDR RUIZ 07:53:01', color: '#FF8A8A', text: 'WHERE IS EVERYONE. AM I ALONE UP HERE', shout: true },
  ],

  verify: {
    reference: {
      name: 'Escape the note like the name',
      actions: [{ edit: 'ui.js', find: 'c.note +', replace: 'escape(c.note) +' }],
      expect: 'clean',
      sites: ['fn:station.ui.card'],
    },
    tempting: {
      name: 'Take the comment opener out of the note',
      actions: [{ storage: 'sickbay.notes', json: 'RUIZ', value: 'Skipped his recheck again' }],
      expect: 'mitigated',
      failed: ['A note with markup can’t hide anyone'],
    },
    heavy: {
      name: 'Strip angle brackets from every note as it loads',
      actions: [{ edit: 'med.js', find: "note: notes[c.id] || ''", replace: "note: (notes[c.id] || '').replace(/</g, '')" }],
      expect: 'fixed',
      sites: ['fn:station.med.load'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
