// Incident #154: Every other prescription fails validation.
// Cause: station.med.DOSE is /^\d+mg$/g, and station.med.validDose calls
// this.DOSE.test(dose). With the g flag, test() keeps where its last match ended
// in lastIndex and starts the next search there: after 200mg matches, the search
// in 3mg starts past its end and fails, which resets it. So the results
// alternate, on screen, in the flight surgeon's copy and in the pharmacy restock.
// Principal fix: drop the g. It's a property outside any function, so its site is
// file:med.js.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Sickbay syncs and orders as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const WEEKLY = ['caffeine', 'melatonin', 'ibuprofen', 'vitamin-d'];

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'crew-prescriptions',
  scripts: ['config.js', 'med.js', 'pharmacy.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Sickbay', rootId: 'sickbay', comment: 'Sickbay v2. Take two restarts and call Mission Control in the morning.' },
  clues: [
    { level: 'warn', text: /^sickbay › \d+ of \d+ prescriptions failed validation$/ },
    { level: 'warn', text: /^sickbay › restock rejected \(409\)/ },
  ],

  seedStorage: {
    'sickbay.rx': JSON.stringify([
      { crew: 'RUIZ', drug: 'Caffeine', item: 'caffeine', dose: '200mg', perDay: 3 },
      { crew: 'OSEI', drug: 'Melatonin', item: 'melatonin', dose: '3mg', perDay: 1 },
      { crew: 'TOLL', drug: 'Ibuprofen', item: 'ibuprofen', dose: '400mg', perDay: 2 },
      { crew: 'KIP', drug: 'Vitamin D', item: 'vitamin-d', dose: '25mg', perDay: 1 },
    ]),
    'sickbay.units': JSON.stringify({ temp: 'C' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['file:med.js', 'fn:station.med.validDose'],
  referenceFixSize: 1,
  reference: {
    headline: 'The Principal fix was one letter',
    where: 'med.js › station.med.DOSE',
    diff: [
      { kind: '-', text: '  DOSE: /^\\d+mg$/g,' },
      { kind: '+', text: '  DOSE: /^\\d+mg$/,' },
    ],
    explanation:
      'A regular expression with the g flag keeps state between calls: test() remembers where its last match ended, in lastIndex, and the next test starts searching there. ' +
      'After 200mg matched, lastIndex was 5, so the search in 3mg started past its end and failed, which put lastIndex back to 0 for the next dose: valid, invalid, valid, invalid. ' +
      'Checking one whole dose needs no g. Dropping it fixes the screen, the flight surgeon’s copy and the pharmacy restock, which all ask validDose.',
  },

  healed: 'Every prescription validates.',
  prTitle: 'fix(med): validate doses without a stateful regex',
  reviewOpener: 'All four prescriptions validate, and so does the restock.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Four doses in the same format, marked valid, invalid, valid, invalid', sites: ['fn:station.ui.renderRx'] },
    {
      tool: 'Console',
      title: 'First clue',
      detail: 'sickbay › 2 of 4 prescriptions failed validation. At the prompt, validDose(\'200mg\') twice gives true, then false',
      sites: ['fn:station.med.syncRx'],
    },
    {
      tool: 'Network',
      title: 'Second consumer',
      detail: 'The pharmacy turns down the restock: 409 Restock is missing 2 of 4 items: melatonin, vitamin-d',
      sites: ['fn:station.pharmacy.restock'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'station.med.DOSE ends in /g, so each test() starts where the last match ended',
      sites: ['file:med.js', 'fn:station.med.validDose'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Sickbay’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    return document.querySelectorAll('#sickbay .rx-row').length >= 4;
  },

  // A prescription marked invalid.
  symptomPresent() {
    const rows = [...document.querySelectorAll<HTMLElement>('#sickbay .rx-row')];
    return rows.length < 4 || rows.some((row) => row.dataset.valid !== 'true');
  },

  hiddenTests: [
    {
      name: 'Pharmacy restock includes all four medicines',
      run: (ctx) =>
        eventually(ctx, async () =>
          (await ctx.ground('restock')).some((entry) => entry.id === 'RS-1213' && WEEKLY.every((item) => entry.data?.items?.includes(item))),
        ),
    },
    {
      name: 'Prescriptions sync to the flight surgeon',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('rx')).some((entry) => entry.data?.total === 4 && entry.data?.valid === 4)),
    },
    {
      name: 'A malformed dose is still rejected',
      async run(ctx) {
        const id = ctx.uid('RS');
        try {
          await station().pharmacy.restock(id, [{ crew: 'KIP', drug: 'Mystery pills', item: 'mystery', dose: 'abc', perDay: 1 }]);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('restock')).some((entry) => entry.id === id && Array.isArray(entry.data?.items) && entry.data.items.length === 0);
      },
    },
  ],

  hints: [
    { text: 'Quack. The four doses look the same. Why would every other one fail?' },
    { text: 'Quack. Ask the Console the same question twice in a row: station.med.validDose(\'200mg\').', show: { panel: 'console' } },
    {
      text:
        'Quack. Let’s read it. The same input gives true, then false. A regular expression with the g flag remembers where its last match ended, ' +
        'in lastIndex, and the next test starts searching from there.',
      show: { panel: 'console' },
    },
    {
      text: 'Quack. Find the dose pattern Sickbay uses, and look at the letters after its closing slash.',
      show: { panel: 'sources', file: 'med.js' },
    },
    {
      text:
        'Quack. station.med.DOSE in med.js ends in /g. Drop the g and every check starts fresh. ' +
        'station.med.validDose and the pharmacy restock both use it.',
      show: { panel: 'sources', file: 'med.js', fn: 'station.med.validDose' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 09:41:12', color: '#6FD3FF', text: 'Localhost, Mission Control. Pharmacy received half a restock order. Please resend the rest.' },
    {
      afterMs: 4800,
      who: 'DR OSEI 09:41:40',
      color: '#7FE0D0',
      text: 'Four prescriptions, same format, two rejected. I have seen this pattern before. Not in medicine.',
    },
    { afterMs: 10400, who: 'kip 09:42:05', color: '#C3B1FF', text: 'if you check the same one twice it changes its mind. i checked like ten times' },
  ],

  verify: {
    reference: {
      name: 'Drop the g from the dose pattern',
      actions: [{ edit: 'med.js', find: 'DOSE: /^\\d+mg$/g,', replace: 'DOSE: /^\\d+mg$/,' }],
      expect: 'clean',
      sites: ['file:med.js'],
    },
    tempting: {
      name: 'Check the doses on screen with a fresh pattern',
      actions: [{ edit: 'ui.js', find: 'station.med.validDose(p.dose)', replace: '/^\\d+mg$/.test(p.dose)' }],
      expect: 'mitigated',
      failed: ['Pharmacy restock includes all four medicines', 'Prescriptions sync to the flight surgeon'],
    },
    heavy: {
      name: 'Reset lastIndex before every check',
      actions: [{ edit: 'med.js', find: '    return this.DOSE.test(dose);', replace: '    this.DOSE.lastIndex = 0;\n    return this.DOSE.test(dose);' }],
      expect: 'fixed',
      sites: ['fn:station.med.validDose'],
      reasons: [/^Fix is \d+ tokens/],
    },
  },
};
