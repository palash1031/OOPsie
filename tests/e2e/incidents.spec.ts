// Every incident in real Chrome. The incidents are found by scanning
// src/puzzles/*/manifest.ts when this file loads (nothing lists them), and each
// gets the same seven cases: it boots broken; the Console holds only the story
// and the clues, with a cue early; the Principal fix grades Clean; the other
// Clean fixes do too; the tempting patch heals the screen but grades Mitigated;
// the heavy-handed fix grades Fixed; and the duck's five hints land where they
// point. The fix paths come from each manifest's `verify` block.
//
//   INCIDENT=nav-burn-clock npx playwright test incidents       one incident
//   INCIDENT=a,b npx playwright test incidents --workers 4      several
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { applyStorage, editedFiles, isConsoleAction, isStorageAction } from '../../src/engine/fixpaths';
import type { ClueAllow, FixPath, GradeReport, HintTarget, PuzzleManifest } from '../../src/engine/types';
import { playUrl } from './helpers';

// Every case runs on its own, so the whole catalogue spreads across workers (--workers 4). Each case restarts the
// station a few times, and the grader can take ~15 s, so give each one room on a busy machine.
test.describe.configure({ mode: 'parallel', timeout: 90_000 });

const puzzles = fileURLToPath(new URL('../../src/puzzles/', import.meta.url));
const stations = fileURLToPath(new URL('../../public/station/', import.meta.url));
const found = readdirSync(puzzles, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(puzzles, entry.name, 'manifest.ts')))
  .map((entry) => entry.name)
  .sort();
const wanted = process.env.INCIDENT?.split(',').map((id) => id.trim()).filter(Boolean);
for (const id of wanted ?? []) if (!found.includes(id)) throw new Error(`INCIDENT=${id}: there's no src/puzzles/${id}/manifest.ts`);
const manifests: PuzzleManifest[] = await Promise.all(
  (wanted ?? found).map(async (id) => (await import(`../../src/puzzles/${id}/manifest.ts`)).manifest as PuzzleManifest),
);

// ---------- Driving a round ----------

const waitReady = (page: Page) => page.waitForFunction(() => window.__oopsie?.ready === true);

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

/** Opens the incident and waits until its station is up and broken. */
async function openBroken(page: Page, m: PuzzleManifest) {
  await page.goto(playUrl(m.id));
  await waitReady(page);
  await page.waitForFunction(() => window.__oopsie.booted() && window.__oopsie.symptomPresent(), null, { timeout: 8000 });
}

const waitMitigated = (page: Page) => page.waitForFunction(() => window.__oopsie.mitigated(), null, { timeout: 15_000 });

async function openPR(page: Page): Promise<GradeReport> {
  await restarting(page, () => page.evaluate(() => void window.__oopsie.openPR()));
  return page.evaluate(() => window.__oopsie.result());
}

/**
 * Applies a fix path the way a player would ship it: each edited file saved once
 * (each save restarts the station), then the storage actions and one restart,
 * then any console actions, which never ship.
 */
async function applyFixPath(page: Page, m: PuzzleManifest, path: FixPath) {
  const originals = Object.fromEntries([...m.scripts, ...m.stylesheets].map((file) => [file, readFileSync(join(stations, m.folder, file), 'utf8')]));
  for (const [file, text] of Object.entries(editedFiles(originals, path))) {
    await restarting(page, () => page.evaluate(([name, source]) => window.__oopsie.saveFile(name, source), [file, text]));
  }
  const storage = path.actions.filter(isStorageAction);
  if (storage.length) {
    const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)!])));
    const after = storage.reduce(applyStorage, before);
    await page.evaluate((next) => {
      localStorage.clear();
      for (const [key, value] of Object.entries(next)) localStorage.setItem(key, value);
    }, after);
    await restarting(page, () => page.reload());
  }
  for (const action of path.actions.filter(isConsoleAction)) {
    await page.evaluate((code) => (0, eval)(code), action.console);
  }
}

const failedChecks = (report: GradeReport) => report.checks.filter((check) => !check.pass).map((check) => check.name).sort();
const sitesOf = (report: GradeReport) => report.changes.map((change) => change.site).sort();

/** A browser console message the incident lists as a clue. Chrome's "Failed to load resource … status of NNN" counts when NNN is in a clue. */
function isClue(clues: ClueAllow[], level: 'warn' | 'error', text: string): boolean {
  if (clues.some((clue) => clue.level === level && text.search(clue.text) >= 0)) return true;
  const status = level === 'error' ? /^Failed to load resource: .*status of (\d{3})/.exec(text)?.[1] : undefined;
  return !!status && clues.some((clue) => clue.text.source.includes(status));
}

/** After a Show me, the place it names is open. */
async function expectLanded(page: Page, target: HintTarget) {
  await expect(page.locator(`#oopsie [data-tab="${target.panel}"]`)).toHaveAttribute('aria-selected', 'true');
  if (target.panel === 'network') {
    const name = target.request.split('/').pop() || target.request;
    const rows = page.locator('#oopsie .dt-net-row', { has: page.locator('.dt-net-name', { hasText: new RegExp('^' + name + '$') }) });
    if ((await rows.count()) > 0) await expect(page.locator('#oopsie .dt-net-row.selected .dt-net-name')).toHaveText(name);
  } else if (target.panel === 'sources') {
    await expect(page.locator('#oopsie .toolbar [data-path]')).toHaveText(target.file); // not Elements' tree nodes, which have data-path too
    if (target.fn) await expect(page.locator('#oopsie .cm-activeLine')).toContainText(target.fn.split('.').pop()!);
  } else if (target.panel === 'application' && target.key) {
    await expect(page.locator(`#oopsie .dt-kv tr[data-key="${target.key}"]`)).toHaveClass(/selected/);
  }
}

// ---------- The seven cases, for every incident ----------

for (const m of manifests) {
  test.describe(`#${m.number} ${m.id}`, () => {
    test('1 boots broken, and the PR stays locked', async ({ page }) => {
      await openBroken(page, m);
      await page.waitForTimeout(2000);
      expect(await page.evaluate(() => window.__oopsie.mitigated())).toBe(false);
      await expect(page.evaluate(() => window.__oopsie.openPR())).rejects.toThrow(/symptom is still there/);
    });

    test('2 keeps the Console to the story and the clues, with a cue within 6 s', async ({ page }) => {
      const noise: string[] = [];
      const cues: number[] = [];
      page.on('console', (message) => {
        const level = message.type() === 'warning' ? 'warn' : message.type() === 'error' ? 'error' : null;
        if (!level) return;
        if (isClue(m.clues, level, message.text())) cues.push(Date.now());
        else noise.push(message.type() + ': ' + message.text());
      });
      page.on('pageerror', (error) => {
        if (isClue(m.clues, 'error', error.message) || isClue(m.clues, 'error', 'Uncaught ' + error.name + ': ' + error.message)) cues.push(Date.now());
        else noise.push('pageerror: ' + error.name + ': ' + error.message);
      });
      await page.goto(playUrl(m.id));
      await waitReady(page);
      const bootedAt = Date.now();
      await page.waitForTimeout(Math.max(...m.story.map((line) => line.afterMs)) + 1000);
      expect(noise, 'console messages that aren’t clues').toEqual([]);
      expect(cues.some((at) => at <= bootedAt + 6000), 'a failing request or a clue in the Console within 6 s of boot').toBe(true);
    });

    test('3 the Principal fix grades Clean', async ({ page }) => {
      const path = m.verify.reference;
      await openBroken(page, m);
      await applyFixPath(page, m, path);
      await waitMitigated(page);
      const report = await openPR(page);
      expect(failedChecks(report)).toEqual([]);
      expect(report.quality).toBe('clean');
      expect(report.masking).toEqual([]);
      expect(report.fixSize).toBe(m.referenceFixSize);
      if (path.sites) expect(sitesOf(report)).toEqual(path.sites);
    });

    test('4 every other Clean fix grades Clean', async ({ browser }) => {
      const paths = m.verify.clean ?? [];
      if (!paths.length) test.info().annotations.push({ type: 'note', description: 'no other Clean fixes' });
      for (const path of paths) {
        const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
        const page = await context.newPage();
        await openBroken(page, m);
        await applyFixPath(page, m, path);
        await waitMitigated(page);
        const report = await openPR(page);
        expect(failedChecks(report), path.name).toEqual([]);
        expect(report.quality, path.name).toBe('clean');
        if (path.sites) expect(sitesOf(report), path.name).toEqual(path.sites);
        await context.close();
      }
    });

    test('5 the tempting patch heals the screen but grades Mitigated', async ({ page }) => {
      const path = m.verify.tempting;
      await openBroken(page, m);
      await applyFixPath(page, m, path);
      await waitMitigated(page);
      const report = await openPR(page);
      expect(report.quality).toBe('mitigated');
      expect(failedChecks(report)).toEqual([...(path.failed ?? [])].sort());
    });

    test('6 the heavy-handed fix heals it, passes every check, and grades Fixed', async ({ page }) => {
      const path = m.verify.heavy;
      await openBroken(page, m);
      await applyFixPath(page, m, path);
      await waitMitigated(page);
      const report = await openPR(page);
      expect(failedChecks(report)).toEqual([]);
      expect(report.quality).toBe('fixed');
      expect(report.reasons).toHaveLength(path.reasons?.length ?? 0);
      for (const reason of path.reasons ?? []) expect(report.reasons.some((r) => reason.test(r)), `${reason} in ${report.reasons.join(' | ')}`).toBe(true);
      if (path.sites) expect(sitesOf(report)).toEqual(path.sites);
    });

    test('7 the duck gives five hints, and each Show me lands where it points', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' }); // lines appear at once
      await openBroken(page, m);
      const ask = page.locator('#oopsie [data-duck-ask]');
      for (const [i, hint] of m.hints.entries()) {
        await ask.click();
        await expect(page.locator('#oopsie [data-bubble-text]')).toHaveText(hint.text);
        await expect(page.locator('#oopsie [data-hint-count]')).toHaveText('×' + (i + 1));
        await expect(page.locator('#oopsie [data-bubble-show]')).toBeVisible({ visible: !!hint.show });
        if (hint.show) {
          await page.locator('#oopsie [data-bubble-show]').click();
          await expectLanded(page, hint.show);
        }
      }
      await expect(page.locator('#oopsie [data-hint-count]')).toHaveText('×5');
      await expect(ask).toBeDisabled();
      await expect(ask).toContainText('Duck’s out of hints');
    });
  });
}
