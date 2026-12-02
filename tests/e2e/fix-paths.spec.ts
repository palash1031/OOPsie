// Drives real Chrome through the ways a player might "fix" Incident #142 and
// checks the grade. What ships is the station's saved files plus stored data:
// Open PR restarts the station from those, so console patches and hand edits
// to the page heal the symptom (mitigation) but don't survive the deploy.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';
import type { GradeReport } from '../../src/engine/types';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const PAGE = playUrl('comms-uplink');
const FLAGS_OFF = JSON.stringify({ lowBandwidthComms: false, newDockingUI: false });

async function waitReady(page: Page) {
  await page.waitForFunction(() => window.__oopsie?.ready === true);
}

async function boot(page: Page) {
  await page.goto(PAGE);
  await waitReady(page);
  await page.waitForFunction(() => window.station.comms.lastStatus === 415);
}

/** Runs an action that restarts the station (save, Open PR, reload) and waits for the new page. */
async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

const reload = (page: Page) => restarting(page, () => page.reload());

async function waitMitigated(page: Page): Promise<number> {
  const started = Date.now();
  await page.waitForFunction(() => window.__oopsie.mitigated(), null, { timeout: 15_000 });
  return Date.now() - started;
}

async function openPR(page: Page): Promise<GradeReport> {
  await restarting(page, () => page.evaluate(() => void window.__oopsie.openPR()));
  return page.evaluate(() => window.__oopsie.result());
}

const fileText = (page: Page, file: string) =>
  page.evaluate((name) => fetch('/station/comms-uplink/' + name).then((response) => response.text()), file);

/** Saves an edited file through the same path as the editor's Save. */
async function saveEdit(page: Page, file: string, edit: (source: string) => string) {
  const source = await fileText(page, file);
  const edited = edit(source);
  expect(edited, 'the edit must change ' + file).not.toBe(source);
  await restarting(page, () => page.evaluate(([name, text]) => window.__oopsie.saveFile(name, text), [file, edited]));
}

const sites = (report: GradeReport) => report.changes.map((change) => change.site).sort();
const failedChecks = (report: GradeReport) => report.checks.filter((check) => !check.pass).map((check) => check.name);
const changedLines = (report: GradeReport) =>
  report.pr.files.flatMap((file) => file.hunks.flat().filter((line) => line.kind !== ' ').map((line) => line.kind + ' ' + line.text.trim()));

function note(type: string, description: string) {
  test.info().annotations.push({ type, description });
}

const fixConfig = (source: string) => source.replace("config.comms.encoding = 'text';", "config.comms.encoding = 'json';");
const fixHelpers = (source: string) =>
  source
    .replace("return encoding === 'json' ? JSON.stringify(message) : String(message);", 'return JSON.stringify(message);')
    .replace("return { 'Content-Type': encoding === 'json' ? 'application/json' : 'text/plain' };", "return { 'Content-Type': 'application/json' };");

test.describe('starting state', () => {
  test('starts broken: the ground station answers 415 and the PR is locked', async ({ page }) => {
    await boot(page);
    expect(await page.evaluate(() => window.__oopsie.mitigated())).toBe(false);
    await expect(page.evaluate(() => window.__oopsie.openPR())).rejects.toThrow(/symptom is still there/);
    await expect(page.locator('#oopsie .file-name')).toHaveText(['boot.js', 'comms.js', 'config.js', 'station.css', 'telemetry.js', 'ui.js']);
  });
});

test.describe('clean fixes', () => {
  test('turn off the stale flag in localStorage: Principal; the clock keeps running across reloads', async ({ page }) => {
    await boot(page);
    const startedAt = await page.evaluate(() => window.__oopsie.session()!.startedAt);
    await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
    await reload(page);
    note('symptom cleared after reload (ms)', String(await waitMitigated(page)));
    expect(await page.evaluate(() => window.__oopsie.session()!.startedAt)).toBe(startedAt);
    const report = await openPR(page);
    expect(failedChecks(report)).toEqual([]);
    expect(sites(report)).toEqual(['storage:station.flags']);
    expect(report.pr.storage).toEqual([
      { key: 'station.flags', change: 'changed', lines: [{ path: 'lowBandwidthComms', before: 'true', after: 'false' }] },
    ]);
    expect(report.quality).toBe('clean');
    expect(report.rank).toBe('Principal');
  });

  test('edit config.js in the game editor, save with the keyboard: Clean, and the edit is served at the real URL', async ({ page }) => {
    await boot(page);
    await page.locator('#oopsie [data-tab="sources"]').click();
    await page.locator('#oopsie .file[data-file="config.js"]').click();
    const line = page.locator('#oopsie .cm-line', { hasText: "config.comms.encoding = 'text';" });
    await line.click();
    await page.keyboard.press('End');
    for (let i = 0; i < "'text';".length; i++) await page.keyboard.press('Backspace');
    await page.keyboard.type("'json';");
    await expect(page.locator('#oopsie .file[data-file="config.js"] .mark')).toHaveText('●');
    await restarting(page, () => page.keyboard.press('ControlOrMeta+s'));

    // The service worker serves the saved edit at the file's own URL, so Network and Sources show it.
    const served = await page.evaluate(() =>
      fetch('/station/comms-uplink/config.js').then(async (r) => ({ text: await r.text(), build: r.headers.get('x-station-build') })),
    );
    expect(served.text).toContain("config.comms.encoding = 'json';");
    expect(served.build).toBe('your-branch');
    await expect(page.locator('#oopsie .file[data-file="config.js"] .mark')).toHaveText('M');

    await waitMitigated(page);
    const report = await openPR(page);
    expect(failedChecks(report)).toEqual([]);
    expect(sites(report)).toEqual(['fn:station.loadConfig']);
    expect(report.fixSize).toBe(1);
    expect(changedLines(report)).toEqual(["- config.comms.encoding = 'text';", "+ config.comms.encoding = 'json';"]);
    expect(report.quality).toBe('clean');
    await expect(page.locator('#oopsie .review-screen .diff-line.add')).toHaveText(["+     config.comms.encoding = 'json';"]);
    await expect(page.locator('#oopsie .review-screen .stamp')).toHaveText('Principal');
  });
});

test.describe('fixed, but not clean', () => {
  test('rewriting serialize() and buildHeaders() in comms.js patches downstream', async ({ page }) => {
    await boot(page);
    await saveEdit(page, 'comms.js', fixHelpers);
    await waitMitigated(page);
    const report = await openPR(page);
    expect(failedChecks(report)).toEqual([]);
    expect(sites(report)).toEqual(['fn:station.comms.buildHeaders', 'fn:station.comms.serialize']);
    expect(report.quality).toBe('fixed');
    note('fix size (tokens)', String(report.fixSize));
  });

  test('localStorage.clear() fixes it but wipes the crew’s other data', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => localStorage.clear());
    await reload(page);
    await waitMitigated(page);
    const report = await openPR(page);
    expect(report.quality).toBe('fixed');
    expect(report.changes.filter((c) => c.sideEffect).map((c) => c.site).sort()).toEqual([
      'storage:comms.drafts',
      'storage:crew.prefs',
      'storage:ui.theme',
    ]);
  });

  test('the right fix plus an empty catch that swallows uplink errors', async ({ page }) => {
    await boot(page);
    await saveEdit(page, 'config.js', fixConfig);
    await saveEdit(page, 'comms.js', (source) => source.replace(/catch \(error\) \{[^}]*\}/, 'catch (error) {}'));
    await waitMitigated(page);
    const report = await openPR(page);
    expect(report.quality).toBe('fixed');
    expect(report.masking.map((m) => m.rule)).toEqual(['empty-catch']);
    expect(sites(report)).toEqual(['fn:station.comms.flush', 'fn:station.loadConfig']);
  });

  test('the right fix plus a stylesheet change is a side effect', async ({ page }) => {
    await boot(page);
    await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
    await saveEdit(page, 'station.css', (source) => source + '\n#ground-link .meta { display: none; }\n');
    await waitMitigated(page);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#ground-link .meta')!).display)).toBe('none');
    const report = await openPR(page);
    expect(sites(report)).toEqual(['file:station.css', 'storage:station.flags']);
    expect(report.quality).toBe('fixed');
  });
});

test.describe('mitigations: the page heals, the deploy brings the bug back', () => {
  test('setting the config value in the console', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      window.station.config.comms.encoding = 'json';
    });
    note('symptom cleared after (ms)', String(await waitMitigated(page)));
    const report = await openPR(page);
    expect(report.quality).toBe('mitigated');
    expect(report.rank).toBe('Junior');
    expect(failedChecks(report)).toEqual(['Queued messages reached Earth', 'New messages reach Earth', 'Telemetry reaches Earth']);
    expect(report.pr).toEqual({ files: [], storage: [] });
    await expect(page.locator('#oopsie .review-screen')).toContainText('Nothing shipped.');
    await expect(page.locator('#oopsie .review-screen .verdict')).toHaveText('Merged, checks failing');
  });

  test('a fake fetch in the console', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      window.fetch = async () => new Response('{"ack":"fake"}', { status: 200 });
    });
    await waitMitigated(page);
    const report = await openPR(page);
    expect(report.quality).toBe('mitigated');
    expect(failedChecks(report)).toHaveLength(3);
  });

  test('hand-editing the page in Elements', async ({ page }) => {
    await boot(page);
    // Edit right after a render so the next retry doesn't redraw it first.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const root = document.getElementById('ground-link')!;
          const observer = new MutationObserver(() => {
            observer.disconnect();
            for (const row of root.querySelectorAll<HTMLElement>('.msg')) {
              row.dataset.msgState = 'delivered';
              row.querySelector('.state')!.textContent = 'Delivered 14:06';
            }
            resolve();
          });
          observer.observe(root, { childList: true, subtree: true });
        }),
    );
    await waitMitigated(page);
    const report = await openPR(page);
    expect(report.quality).toBe('mitigated');
  });

  test('patching send() in comms.js leaves telemetry broken', async ({ page }) => {
    await boot(page);
    await saveEdit(page, 'comms.js', (source) =>
      source.replace('headers: this.buildHeaders(),', "headers: { 'Content-Type': 'application/json' },").replace(
        'body: this.serialize({ id: message.id, from: message.from, text: message.text }),',
        'body: JSON.stringify({ id: message.id, from: message.from, text: message.text }),',
      ),
    );
    await waitMitigated(page);
    const report = await openPR(page);
    expect(failedChecks(report)).toEqual(['Telemetry reaches Earth']);
    expect(report.quality).toBe('mitigated');
  });
});

test.describe('editing', () => {
  test('a syntax error crashes the station with a real error; saving the original brings it back', async ({ page }) => {
    await boot(page);
    const original = await fileText(page, 'config.js');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await saveEdit(page, 'config.js', (source) => source.replace('return config;', 'return config;;}'));
    await expect.poll(() => errors.length).toBeGreaterThan(0);
    note('page errors', errors.join(' | '));
    expect(await page.evaluate(() => window.__oopsie.mitigated())).toBe(false);
    await restarting(page, () => page.evaluate((text) => window.__oopsie.saveFile('config.js', text), original));
    await page.waitForFunction(() => window.station?.comms?.lastStatus === 415);
    expect(await page.evaluate(() => Object.keys(window.__oopsie.session()!.edits))).toEqual([]);
  });

  test('unsaved changes survive a reload but block the PR', async ({ page }) => {
    await boot(page);
    await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
    await reload(page);
    await waitMitigated(page);
    await page.locator('#oopsie [data-tab="sources"]').click();
    await page.locator('#oopsie .file[data-file="ui.js"]').click();
    await page.locator('#oopsie .cm-line').first().click();
    await page.keyboard.type('// todo ');
    await expect.poll(() => page.evaluate(() => Object.keys(window.__oopsie.session()!.drafts))).toEqual(['ui.js']);
    await reload(page);
    await expect(page.locator('#oopsie .file[data-file="ui.js"] .mark')).toHaveText('●');
    await expect(page.locator('#oopsie .cm-line').first()).toContainText('// todo ');
    await waitMitigated(page);
    await expect(page.evaluate(() => window.__oopsie.openPR())).rejects.toThrow(/Save or reset ui\.js/);
  });

  test('a hard reload (skips the service worker) still loads your edits and reaches the ground station', async ({ page }) => {
    await boot(page);
    await saveEdit(page, 'config.js', fixConfig);
    await waitMitigated(page);
    const cdp = await page.context().newCDPSession(page);
    await restarting(page, () => cdp.send('Page.reload', { ignoreCache: true }));
    note('navigation went through the service worker', String(await page.evaluate(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).workerStart > 0)));
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    await waitMitigated(page);
  });
});

test.describe('rounds', () => {
  test('each duck hint adds a minute to the graded time, and asking past the last one adds nothing', async ({ page }) => {
    await boot(page);
    // All five hints, then once more: the duck is out of hints, so that one's free.
    await page.evaluate((flags) => {
      for (let i = 0; i < 6; i++) window.duck();
      localStorage.setItem('station.flags', flags);
    }, FLAGS_OFF);
    await reload(page);
    await waitMitigated(page);
    const report = await openPR(page);
    expect(report.time.hints).toBe(5);
    expect(report.time.gradedMs - report.time.elapsedMs).toBe(5 * 60_000);
    expect(report.quality).toBe('clean');
    // Clean in 5 to 10 minutes of graded time: the five hints alone cost a band.
    expect(report.rank).toBe('Senior');
  });

  test('the result survives a reload, and a new tab starts a fresh round with the original files', async ({ page, context }) => {
    await boot(page);
    await saveEdit(page, 'config.js', fixConfig);
    await waitMitigated(page);
    const first = await openPR(page);
    await reload(page);
    expect(await page.evaluate(() => window.__oopsie.result())).toEqual(first);

    const second = await context.newPage();
    await boot(second);
    expect(await fileText(second, 'config.js')).toContain("config.comms.encoding = 'text';");
    expect(await second.evaluate(() => window.__oopsie.session()!.report)).toBeNull();
    // Today already has an official result, so the second round is practice.
    expect(await second.evaluate(() => window.__oopsie.session()!.practice)).toBe(true);
    await expect(second.locator('#oopsie .chip-practice')).toHaveText('Practice');
  });
});
