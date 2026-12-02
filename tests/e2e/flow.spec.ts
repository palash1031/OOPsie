// The game around the incident: the splash, the station and its alarm, copying
// the page, closing as won't fix, practice runs, and the duty record.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrlPattern } from './helpers';
import type { GradeReport } from '../../src/engine/types';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const FLAGS_OFF = JSON.stringify({ lowBandwidthComms: false, newDockingUI: false });

async function waitReady(page: Page) {
  await page.waitForFunction(() => window.__oopsie?.ready === true);
}

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

/** Splash → Report for duty → wait for the page → Copy that. Returns when the incident has loaded. */
async function reportForDuty(page: Page): Promise<number> {
  await page.goto('/');
  await expect(page.locator('#app .title')).toHaveText('OOPsie');
  await page.locator('#app [data-report]').click();
  await expect(page.locator('#app .panel-title')).toHaveText('All systems nominal');
  await expect(page.locator('#app .alarm-title')).toHaveText('Messages to Earth are stuck on “Sending…”', { timeout: 8000 });
  const copiedAt = await page.evaluate(() => Date.now());
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  await page.waitForFunction(() => window.station?.comms?.lastStatus === 415);
  return copiedAt;
}

async function fixAndShip(page: Page): Promise<GradeReport> {
  await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
  await restarting(page, () => page.reload());
  await page.waitForFunction(() => window.__oopsie.mitigated());
  await restarting(page, () => page.locator('#oopsie [data-pr]').click());
  return page.evaluate(() => window.__oopsie.result());
}

test('splash to alarm to incident: the clock starts when you copy the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app .waiting')).toContainText('Incident #142 is waiting');
  await expect(page.locator('#app .record-value').first()).toHaveText('0 days');
  const copiedAt = await reportForDuty(page);
  const session = await page.evaluate(() => window.__oopsie.session()!);
  expect(session.startedAt).toBeGreaterThanOrEqual(copiedAt);
  expect(session.practice).toBe(false);
  await expect(page.locator('#oopsie .sev-chip')).toContainText('Comms');
  await expect(page.locator('#oopsie [data-pr]')).toBeDisabled();
  await expect(page.locator('#oopsie .bubble-text')).toContainText('talking in the Console');
  await expect(page.locator('#oopsie [data-tab="console"]')).toHaveAttribute('aria-selected', 'true');
});

test('clicking the failing module on the station also goes in (and works with reduced motion)', async ({ page }) => {
  // The station bobs forever, so it's never "stable" for an automated click; reduced motion stills it.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/station');
  const enter = page.locator('#app button.callout.broken');
  await expect(enter).toContainText('Click to enter', { timeout: 8000 });
  await enter.click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
});

test('a shipped fix shows the review, then the debrief, and lands on the duty record', async ({ page }) => {
  await reportForDuty(page);
  await fixAndShip(page);
  await expect(page.locator('#oopsie .review-screen .stamp')).toHaveText('Principal');
  await expect(page.locator('#oopsie .review-text')).toContainText('nothing else touched');
  await page.locator('#oopsie [data-debrief]').click();
  await expect(page.locator('#oopsie .debrief-title')).toHaveText('Incident #142 resolved');
  await expect(page.locator('#oopsie .matrix-cell.you')).toContainText('Principal');
  await expect(page.locator('#oopsie .trail-step.yours .trail-title')).toHaveText('Root cause');
  await expect(page.locator('#oopsie .share-text')).toContainText('SEV-2 Comms  Principal');
  await expect(page.locator('#oopsie .share-text')).toHaveText(/Duck ×\d+\s+https:\/\/oopsie-daily\.netlify\.app$/);

  await page.locator('#oopsie [data-station]').first().click();
  await page.waitForURL('**/#/station');
  await expect(page.locator('#app .panel-title')).toHaveText('Shift complete');
  await expect(page.locator('#app .callout.repaired')).toContainText('Repaired');

  await page.goto('/');
  await expect(page.locator('#app .waiting')).toContainText('closed as Principal');
  await expect(page.locator('#app .record-value').nth(0)).toHaveText('1 day');
  await expect(page.locator('#app .record-value').nth(1)).toHaveText('100%');
  await expect(page.locator('#app .record-value').nth(2)).toHaveText('Principal');
  await expect(page.locator('#app .shift.ok')).toHaveCount(1);
});

test('the debrief can be reopened from the station after the shift', async ({ page }) => {
  await reportForDuty(page);
  await fixAndShip(page);
  await page.goto('/#/station');
  await page.locator('#app [data-debrief]').click();
  await expect(page.locator('#app .debrief-title')).toHaveText('Incident #142 resolved');
  await expect(page.locator('#app .streak-big')).toContainText('1');
});

test('close as won’t fix ends the round unresolved, ranks you Fired and shows the Principal fix', async ({ page }) => {
  await reportForDuty(page);
  await page.locator('#oopsie [data-wontfix]').click();
  await expect(page.locator('#oopsie .modal-title')).toHaveText('Close as won’t fix?');
  await expect(page.locator('#oopsie .modal-layer')).toContainText('you’re ranked Fired');
  await page.locator('#oopsie [data-action="close"]').click();
  await expect(page.locator('#oopsie .debrief-title')).toHaveText('Incident #142 closed as won’t fix');
  await expect(page.locator('#oopsie .stamp')).toHaveText('Fired');
  await expect(page.locator('#oopsie .stamp')).toHaveClass(/stamp-fired/);
  await expect(page.locator('#oopsie .debrief-stamp')).toContainText("Won't fix, gave up at");
  // The matrix has a won't-fix row, Fired at any speed, and that's where you landed.
  await expect(page.locator('#oopsie .matrix-cell.fired')).toHaveCount(1);
  await expect(page.locator('#oopsie .matrix-cell.you')).toHaveCount(1);
  await expect(page.locator('#oopsie .matrix-cell.you')).toContainText('Fired');
  await expect(page.locator('#oopsie .share-text')).toContainText("SEV-2 Comms  Fired (won't fix)");
  await expect(page.locator('#oopsie .card-green')).toContainText('lowBandwidthComms');
  await expect(page.locator('#oopsie .shift.fired.today')).toHaveCount(1);

  await page.goto('/#/station');
  await expect(page.locator('#app .panel-sub')).toContainText('closed as won’t fix, ranked Fired');

  await page.goto('/');
  await expect(page.locator('#app .waiting')).toContainText('closed as won’t fix, ranked Fired');
  await expect(page.locator('#app .record-value').nth(0)).toHaveText('0 days');
  await expect(page.locator('#app .record-value').nth(1)).toHaveText('0%');
  await expect(page.locator('#app .record-value').nth(2)).toHaveText('Fired');
  await expect(page.locator('#app .shift.fired')).toHaveCount(1);
});

test('a won’t fix saved before Fired existed (no rank) reads as Fired', async ({ page }) => {
  await page.goto('/');
  const id = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        // Today's shift day (pinned to #142's), as the game stored it before Fired: rank null.
        const day = sessionStorage.getItem('oopsie:today')!;
        const record = { id: day + ':comms-uplink', day, incident: 'comms-uplink', practice: false, outcome: 'wontfix', rank: null, elapsedMs: 95_000, hints: 1, report: null, at: Date.now() };
        const open = indexedDB.open('oopsie', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put([record], 'history');
          tx.oncomplete = () => resolve(record.id);
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.locator('#app .waiting')).toContainText('closed as won’t fix, ranked Fired');
  await expect(page.locator('#app .record-value').nth(2)).toHaveText('Fired');
  await expect(page.locator('#app .shift.fired')).toHaveCount(1);
  await page.goto('/#/debrief/' + encodeURIComponent(id));
  await expect(page.locator('#app .stamp')).toHaveText('Fired');
  await expect(page.locator('#app .share-text')).toContainText("SEV-2 Comms  Fired (won't fix)");
});

test('cancelling won’t fix keeps the round going', async ({ page }) => {
  await reportForDuty(page);
  await page.locator('#oopsie [data-wontfix]').click();
  await page.locator('#oopsie [data-action="keep"]').click();
  await expect(page.locator('#oopsie .modal-layer')).toHaveCount(0);
  await expect(page.locator('#oopsie .module-screen')).toBeVisible();
});

test('leaving mid-incident: the station shows it in progress, with the clock still running', async ({ page }) => {
  await reportForDuty(page);
  await page.goto('/#/station');
  await expect(page.locator('#app [data-copy]')).toHaveText('Back to the incident');
  await expect(page.locator('#app [data-clock-label]')).toHaveText('Mission elapsed');
  await expect(page.locator('#app [data-clock]')).toHaveText(/^T\+00:00:\d\d$/);
  const startedAt = await page.evaluate(() => JSON.parse(sessionStorage.getItem('oopsie:session:comms-uplink')!).startedAt);
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  expect(await page.evaluate(() => window.__oopsie.session()!.startedAt)).toBe(startedAt);
});

test('a practice run after the shift is marked and not recorded', async ({ page }) => {
  await reportForDuty(page);
  await fixAndShip(page);
  await page.goto('/#/station');
  await page.locator('#app [data-practice]').click();
  await expect(page.locator('#app .alarm .chip-practice')).toHaveText('Practice run, not recorded');
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  expect(await page.evaluate(() => window.__oopsie.session()!.practice)).toBe(true);
  await expect(page.locator('#oopsie .chip-practice')).toHaveText('Practice');
  await page.waitForFunction(() => window.station?.comms?.lastStatus === 415);
  await fixAndShip(page);
  await expect(page.locator('#oopsie .review-screen .chip-practice')).toHaveText('Practice run, not recorded');
  await page.goto('/');
  await expect(page.locator('#app .shift.ok')).toHaveCount(1);
  await expect(page.locator('#app .record-value').first()).toHaveText('1 day');
});

test('the menu opens How to play and toggles sound', async ({ page }) => {
  await page.goto('/');
  await page.locator('#app [data-menu-open]').click();
  await page.locator('#app [data-item="howto"]').click();
  await expect(page.locator('#app .modal-title')).toHaveText('How to play');
  await page.keyboard.press('Escape');
  await page.locator('#app [data-menu-open]').click();
  await expect(page.locator('#app [data-item="sound"]')).toHaveText(/Sound: on/);
  await page.locator('#app [data-item="sound"]').click();
  await expect(page.locator('#app [data-item="sound"]')).toHaveText(/Sound: off/);
  // Settings live in IndexedDB; wait for the write before reloading.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open('oopsie');
            open.onsuccess = () => {
              const get = open.result.transaction('kv').objectStore('kv').get('settings');
              get.onsuccess = () => resolve(get.result?.sound);
            };
          }),
      ),
    )
    .toBe(false);
  await page.reload();
  await page.locator('#app [data-menu-open]').click();
  await expect(page.locator('#app [data-item="sound"]')).toHaveText(/Sound: off/);
});

test('the console stays clean apart from the story and the real clues', async ({ page }) => {
  const noise: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /status of 415/.test(m.text())) return; // the clue: Chrome logs the rejected uplink
    if (m.type() === 'warning' && /^comms › uplink rejected by ground \(415\)/.test(m.text())) return; // the clue
    if (m.type() === 'error' || m.type() === 'warning') noise.push(m.type() + ': ' + m.text());
  });
  page.on('pageerror', (e) => noise.push('pageerror: ' + e.message));
  await reportForDuty(page);
  await page.locator('#oopsie [data-tab="sources"]').click();
  await page.locator('#oopsie .file[data-file="config.js"]').click();
  await page.locator('#oopsie .cm-line').first().waitFor();
  await fixAndShip(page);
  await page.locator('#oopsie [data-debrief]').click();
  await page.locator('#oopsie .debrief-screen').waitFor();
  expect(noise).toEqual([]);
});
