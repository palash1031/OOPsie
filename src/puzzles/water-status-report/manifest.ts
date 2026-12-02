// Incident #168: Reclaim's report reads "Potable water at ${level}%".
// Cause: station.water.statusLine(level) in reclaim.js returns
// 'Potable water at ${level}%' in single quotes. Placeholders only fill in inside
// backtick strings (template literals), so the header, the daily water report to
// Earth and the crew digest all carry the placeholder as plain text, and Earth
// turns the report and the digest down with a 422.
// Principal fix: backticks in statusLine (7 tokens: the metric counts a template's
// parts). 'Potable water at ' + level + '%' is also Clean.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: the report and the digest go out as Reclaim boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'water-status-report',
  scripts: ['config.js', 'reclaim.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Reclaim', rootId: 'reclaim', comment: 'Reclaim v4. Today’s coffee is yesterday’s coffee.' },
  clues: [
    // Earth turns down the report and the digest with a 422 each.
    { level: 'warn', text: /^reclaim › water report rejected by Earth \(422\): / },
    { level: 'warn', text: /^reclaim › crew digest rejected \(422\): / },
  ],

  seedStorage: {
    'water.report': JSON.stringify({ daily: true }),
    'water.prefs': JSON.stringify({ units: 'L' }),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.water.statusLine'],
  referenceFixSize: 7,
  reference: {
    headline: 'The Principal fix was a pair of backticks',
    where: 'reclaim.js › station.water.statusLine',
    diff: [
      { kind: '-', text: "    return 'Potable water at ${level}%';" },
      { kind: '+', text: '    return `Potable water at ${level}%`;' },
    ],
    explanation:
      'A ${level} placeholder only fills in inside a template literal, a string in backticks. ' +
      'In single quotes it is just eight characters, so Reclaim’s header, the water report to Earth and Dr. Osei’s digest all said ${level} instead of 82. ' +
      'All three get their line from statusLine, so backticks there fix all three. Patching each place the line shows leaves the next one garbled.',
  },

  healed: 'The status report has real numbers.',
  prTitle: 'fix(water): use a template literal for the status line',
  reviewOpener: 'Earth knows how much water you have, and so does Osei.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'The header reads Potable water at ${level}%, placeholder and all', sites: ['fn:station.ui.render'] },
    {
      tool: 'Network',
      title: 'What Earth got',
      detail: 'The report’s payload has "text": "Potable water at ${level}%", and Earth answers 422: Report contains an unfilled placeholder: ${level}',
      sites: ['fn:station.water.report', 'fn:station.water.sendDigest'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'statusLine builds the line in single quotes, so ${level} stays as text',
      sites: ['fn:station.water.statusLine'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Reclaim’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  // Up once Reclaim's line is drawn and Earth has answered what it sent.
  booted() {
    return (
      !!document.querySelector('#reclaim .status-line')?.textContent &&
      !!document.querySelector('#reclaim .outbox li') &&
      !document.querySelector('#reclaim .outbox li[data-status="sending"]')
    );
  },

  // The header shows the placeholder instead of the level.
  symptomPresent() {
    const line = document.querySelector('#reclaim .status-line')?.textContent ?? '';
    return !line || line.includes('${');
  },

  hiddenTests: [
    {
      name: 'Earth’s report has the real level',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('report')).some((entry) => entry.id === 'WR-1227' && entry.data?.text === 'Potable water at 82%')),
    },
    {
      name: 'The crew digest has the real level',
      run: (ctx) =>
        eventually(ctx, async () => (await ctx.ground('digest')).some((entry) => entry.id === 'DG-1227' && entry.data?.lines?.includes('Potable water at 82%'))),
    },
    {
      name: 'A new level reads right',
      async run(ctx) {
        const id = ctx.uid('WR');
        try {
          // The potable tank drops to 47%, and Reclaim files a report about it.
          await station().water.report(id, 47);
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('report')).some((entry) => entry.id === id && entry.data?.text === 'Potable water at 47%');
      },
    },
  ],

  hints: [
    { text: 'Quack. The report should have a number in it. Why does it say ${level}?' },
    {
      text: 'Quack. Look at the report line on Reclaim, then the Payload of the failing /api/water/report request.',
      show: { panel: 'network', request: '/api/water/report' },
    },
    {
      text:
        'Quack. Let’s read it. The payload says text: "Potable water at ${level}%", and Earth answers 422: ' +
        'Report contains an unfilled placeholder: ${level}. The dollar-and-braces placeholder was sent as plain characters, so nothing filled it in.',
      show: { panel: 'network', request: '/api/water/report' },
    },
    {
      text: 'Quack. In JavaScript, ${...} placeholders only work inside backtick strings. Find where the line is built.',
      show: { panel: 'sources', file: 'reclaim.js' },
    },
    {
      text:
        'Quack. station.water.statusLine in reclaim.js builds the line in single quotes, so ${level} stays as text. ' +
        'Use backticks. The crew digest uses the same line.',
      show: { panel: 'sources', file: 'reclaim.js', fn: 'station.water.statusLine' },
    },
  ],

  story: [
    {
      afterMs: 1200,
      who: 'MCC 18:02:14',
      color: '#6FD3FF',
      text: 'Localhost, Mission Control. Your water report reads: potable water at dollar, brace, level, brace, percent. Please advise.',
    },
    {
      afterMs: 4800,
      who: 'DR OSEI 18:02:40',
      color: '#7FE0D0',
      text: 'The crew digest says the same. I would like to know how much water we have before I prescribe drinking it.',
    },
    { afterMs: 10400, who: 'kip 18:03:05', color: '#C3B1FF', text: 'i switched the report to the new template style. looked cleaner' },
  ],

  verify: {
    reference: {
      name: 'Build the line in backticks',
      actions: [{ edit: 'reclaim.js', find: "'Potable water at ${level}%'", replace: '`Potable water at ${level}%`' }],
      expect: 'clean',
      sites: ['fn:station.water.statusLine'],
    },
    clean: [
      {
        name: 'Join the line with plus signs',
        actions: [{ edit: 'reclaim.js', find: "'Potable water at ${level}%'", replace: "'Potable water at ' + level + '%'" }],
        expect: 'clean',
        sites: ['fn:station.water.statusLine'],
      },
    ],
    tempting: {
      name: 'Fill the placeholder in where the header shows it',
      actions: [
        {
          edit: 'ui.js',
          find: "textContent = water.statusLine(level);",
          replace: "textContent = water.statusLine(level).replace('${level}', level);",
        },
      ],
      expect: 'mitigated',
      failed: ['A new level reads right', 'Earth’s report has the real level', 'The crew digest has the real level'],
    },
    heavy: {
      name: 'Fill the placeholder in everywhere the line is used',
      actions: [
        {
          edit: 'ui.js',
          find: "textContent = water.statusLine(level);",
          replace: "textContent = water.statusLine(level).replace('${level}', level);",
        },
        { edit: 'reclaim.js', find: 'const text = this.statusLine(level);', replace: "const text = this.statusLine(level).replace('${level}', level);" },
        { edit: 'reclaim.js', find: 'const lines = [this.statusLine(level)];', replace: "const lines = [this.statusLine(level).replace('${level}', level)];" },
      ],
      expect: 'fixed',
      sites: ['fn:station.ui.render', 'fn:station.water.report', 'fn:station.water.sendDigest'],
      reasons: [/downstream/, /^Fix is \d+ tokens/],
    },
  },
};
