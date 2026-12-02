// The daily rotation, in the browser, with "today" pinned (oopsie:today): which
// incident a day pages, reruns, a round left open across midnight, two open
// rounds in one tab, and practice for anything that isn't today's. The incidents
// are whatever this build has, so on a branch with only #142 the scenarios that
// need a second incident are skipped; with #143 merged, they run.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import type { IncidentMeta, PuzzleManifest } from '../../src/engine/types';
import { LAUNCH_DAY, pinToday, playUrl, playUrlPattern, setToday } from './helpers';

const puzzles = fileURLToPath(new URL('../../src/puzzles/', import.meta.url));
const metas: IncidentMeta[] = await Promise.all(
  readdirSync(puzzles, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(puzzles, entry.name, 'meta.ts')))
    .map(async (entry) => (await import(`../../src/puzzles/${entry.name}/meta.ts`)).meta as IncidentMeta),
);
// The calendar's two constants, as rotation.ts sets them (it can't be imported here: it finds metas with import.meta.glob).
const rotationSource = readFileSync(join(puzzles, 'rotation.ts'), 'utf8');
const CATALOGUE_START = /export const CATALOGUE_START = '(\d{4}-\d{2}-\d{2})'/.exec(rotationSource)![1];
const FIRST_NUMBER = Number(/export const FIRST_NUMBER = (\d+)/.exec(rotationSource)![1]);

const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const airDate = (meta: IncidentMeta) => meta.date ?? addDays(CATALOGUE_START, meta.number - FIRST_NUMBER);
const airing = (day: string) => metas.find((meta) => airDate(meta) === day);
const NEXT_DAY = addDays(LAUNCH_DAY, 1);
/** The incident that airs the day after launch, if this build has it. */
const second = airing(NEXT_DAY);
const FLAGS_OFF = JSON.stringify({ lowBandwidthComms: false, newDockingUI: false });

const waitReady = (page: Page) => page.waitForFunction(() => window.__oopsie?.ready === true);

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

/** Splash → Report for duty → the alarm. */
async function toAlarm(page: Page) {
  await page.goto('/');
  await page.locator('#app [data-report]').click();
  await expect(page.locator('#app .alarm-title')).toBeVisible({ timeout: 8000 });
}

/** #142's Principal fix, then Open PR. */
async function fix142AndShip(page: Page) {
  await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
  await restarting(page, () => page.reload());
  await page.waitForFunction(() => window.__oopsie.mitigated(), null, { timeout: 8000 });
  await restarting(page, () => page.locator('#oopsie [data-pr]').click());
  return page.evaluate(() => window.__oopsie.result());
}

const storage = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])));

test('#142’s old address still works, and /play/ alone opens today’s incident', async ({ page }) => {
  await pinToday(page, LAUNCH_DAY);
  await page.goto('/play/comms-uplink/');
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  await page.goto('/play/');
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await page.goto('/play/?incident=no-such-incident');
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  await expect(page).toHaveTitle('Station Localhost: Comms');
});

test('the first catalogue day pages #143, or reruns #142 while #143 isn’t merged', async ({ page }) => {
  const paged = airing(CATALOGUE_START);
  const expected = paged ?? metas.find((meta) => meta.number === 142)!;
  await pinToday(page, CATALOGUE_START);
  await page.goto('/');
  await expect(page.locator('#app .waiting').first()).toHaveText(`Incident #${expected.number}${paged ? '' : ' (a rerun)'} is waiting`);
  await toAlarm(page);
  await expect(page.locator('#app .alarm-title')).toHaveText(expected.title);
  await expect(page.locator('#app .incident-id')).toHaveText('Incident #' + expected.number);
  await expect(page.locator('#app .alarm .chip-rerun')).toHaveCount(paged ? 0 : 1);
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(playUrlPattern(expected.id));
  await waitReady(page);
  expect(await page.evaluate(() => window.__oopsie.session()!)).toMatchObject({ day: CATALOGUE_START, practice: false, rerun: !paged });
});

test('a day past the last incident reruns an earlier one, marked Rerun on the page, the incident and the share line', async ({ page }) => {
  await pinToday(page, '2031-01-01');
  await page.goto('/');
  const waiting = await page.locator('#app .waiting').first().textContent();
  const number = Number(/^Incident #(\d+) \(a rerun\) is waiting$/.exec(waiting!)![1]);
  await toAlarm(page);
  await expect(page.locator('#app .alarm .chip-rerun')).toHaveText('Rerun');
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(/\/play\/\?incident=/);
  await waitReady(page);
  await expect(page.locator('#oopsie .chip-rerun')).toHaveText('Rerun');
  expect(await page.evaluate(() => window.__oopsie.session()!)).toMatchObject({ day: '2031-01-01', practice: false, rerun: true });
  await page.locator('#oopsie [data-wontfix]').click();
  await page.locator('#oopsie [data-action="close"]').click();
  await expect(page.locator('#oopsie .share-text')).toContainText(`OOPsie #${number} (rerun)  Station Localhost`);
  await expect(page.locator('#oopsie .debrief-screen')).toContainText('pages the next incident at midnight');
});

test('a round paged before midnight and finished after it counts for the day it was paged', async ({ page }) => {
  await pinToday(page, LAUNCH_DAY);
  await toAlarm(page);
  await page.locator('#app [data-copy]').click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);

  await setToday(page, NEXT_DAY); // midnight passes
  await page.goto('/');
  if (second && second.id !== 'comms-uplink') {
    await expect(page.locator('#app .waiting').first()).toHaveText(`Incident #${second.number} is waiting`);
    await expect(page.locator('#app .open-round')).toContainText('Incident #142 from yesterday is still open.');
    await page.locator('#app [data-resume]').click();
  } else {
    // Only #142 merged: the next day reruns it, and the open round is still the one in progress.
    await expect(page.locator('#app .waiting').first()).toHaveText('Incident #142 in progress. The clock is running.');
    await page.goto(playUrl('comms-uplink'));
  }
  await page.waitForURL(playUrlPattern('comms-uplink'));
  await waitReady(page);
  const report = await fix142AndShip(page);
  expect(report.quality).toBe('clean');
  expect(await page.evaluate(() => window.__oopsie.session()!.day)).toBe(LAUNCH_DAY);

  // Yesterday is on the record, and today's page is still waiting.
  await page.goto('/');
  await expect(page.locator('#app .record-value').first()).toHaveText('1 day');
  await expect(page.locator('#app .shift').nth(28)).toHaveClass(/\bok\b/);
  await expect(page.locator('#app .shift').nth(29)).not.toHaveClass(/\bok\b/);
  await expect(page.locator('#app .open-round')).toHaveCount(0);
});

test('two open rounds in one tab keep their own stored data', async ({ page }) => {
  test.skip(!second || second.id === 'comms-uplink', 'needs an incident airing the day after launch');
  const other: PuzzleManifest = (await import(`../../src/puzzles/${second!.id}/manifest.ts`)).manifest;
  await pinToday(page, LAUNCH_DAY);
  await page.goto(playUrl('comms-uplink'));
  await waitReady(page);
  await page.evaluate(() => localStorage.setItem('station.flags', '{"lowBandwidthComms":false,"newDockingUI":false}'));
  const first = await storage(page);

  await setToday(page, NEXT_DAY);
  await page.goto(playUrl(other.id));
  await waitReady(page);
  expect(await storage(page)).toEqual(other.seedStorage);
  await page.evaluate(() => localStorage.setItem('test.marker', 'today'));
  const secondData = await storage(page);

  await page.goto(playUrl('comms-uplink'));
  await waitReady(page);
  expect(await storage(page)).toEqual(first);
  await page.goto(playUrl(other.id));
  await waitReady(page);
  expect(await storage(page)).toEqual(secondData);
});

test('an incident that isn’t today’s plays as practice', async ({ page }) => {
  test.skip(!second || second.id === 'comms-uplink', 'needs an incident airing the day after launch');
  await pinToday(page, NEXT_DAY);
  await page.goto(playUrl('comms-uplink'));
  await waitReady(page);
  expect(await page.evaluate(() => window.__oopsie.session()!.practice)).toBe(true);
  await expect(page.locator('#oopsie .chip-practice')).toHaveText('Practice');
  await page.goto(playUrl(second!.id));
  await waitReady(page);
  expect(await page.evaluate(() => window.__oopsie.session()!.practice)).toBe(false);
});
