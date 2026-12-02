// The in-game DevTools next to the module: Console, Network, Application,
// Elements and Sources, and how what you do in each one ships (or doesn't).
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';
import type { GradeReport } from '../../src/engine/types';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const PAGE = playUrl('comms-uplink');

async function waitReady(page: Page) {
  await page.waitForFunction(() => window.__oopsie?.ready === true);
}

async function boot(page: Page) {
  await page.goto(PAGE);
  await waitReady(page);
  await page.waitForFunction(() => window.station.comms.lastStatus === 415);
}

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

async function openPR(page: Page): Promise<GradeReport> {
  await page.waitForFunction(() => window.__oopsie.mitigated(), null, { timeout: 15_000 });
  await restarting(page, () => page.locator('#oopsie [data-pr]').click());
  return page.evaluate(() => window.__oopsie.result());
}

const tab = (page: Page, name: string) => page.locator('#oopsie [data-tab="' + name + '"]').click();

async function runInConsole(page: Page, code: string) {
  const input = page.locator('#oopsie .dt-prompt textarea');
  await input.fill(code);
  await input.press('Enter');
}

test('the Console opens first, with the crew, the station’s warnings and the failed requests', async ({ page }) => {
  await boot(page);
  const panel = page.locator('#oopsie [data-panel="console"]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.dt-row', { hasText: '[MCC 14:02:11]' })).toBeVisible({ timeout: 8000 });
  const warning = panel.locator('.dt-row.level-warn', { hasText: 'uplink rejected by ground (415)' }).first();
  await expect(warning).toBeVisible();
  await expect(warning.locator('.dt-src')).toHaveText(/^comms\.js:\d+$/);
  await expect(panel.locator('.dt-row.kind-net', { hasText: /POST http:\/\/localhost:\d+\/uplink 415 \(Unsupported Media Type\)/ }).first()).toBeVisible();
  await expect(page.locator('#oopsie [data-console-badge]')).toBeVisible();
});

test('a source link in the Console opens that line in Sources', async ({ page }) => {
  await boot(page);
  const link = page.locator('#oopsie .dt-row.level-warn .dt-src').first();
  const target = await link.textContent();
  const line = Number(target!.split(':')[1]);
  await link.click();
  await expect(page.locator('#oopsie [data-tab="sources"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#oopsie [data-path]')).toHaveText('comms.js');
  await expect(page.locator('#oopsie .cm-lineNumbers .cm-activeLineGutter')).toHaveText(String(line));
  await expect(page.locator('#oopsie .cm-activeLine')).toContainText('console.warn(');
});

test('the Console runs code on the station; a console patch heals the page but doesn’t ship', async ({ page }) => {
  await boot(page);
  await runInConsole(page, 'station.config.comms.encoding');
  await expect(page.locator('#oopsie .dt-row.kind-result .dt-row-body').last()).toHaveText("'text'");
  await runInConsole(page, 'station.config.comms');
  const result = page.locator('#oopsie .dt-row.kind-result').last();
  await expect(result).toContainText("{endpoint: '/uplink', retries: Infinity, encoding: 'text'}");
  await result.locator('.v-toggle').click();
  await expect(result.locator('.v-prop', { hasText: 'retries' })).toContainText('Infinity');
  await runInConsole(page, 'await Promise.resolve(41 + 1)');
  await expect(page.locator('#oopsie .dt-row.kind-result .dt-row-body').last()).toHaveText('42');
  await runInConsole(page, 'nope.nothing');
  await expect(page.locator('#oopsie .dt-row.level-error').last()).toContainText('ReferenceError: nope is not defined');

  await runInConsole(page, "station.config.comms.encoding = 'json'");
  const report = await openPR(page);
  expect(report.quality).toBe('mitigated');
});

test('Network shows the rejected uplink: text/plain going out, JSON expected back', async ({ page }) => {
  await boot(page);
  await tab(page, 'network');
  await page.locator('#oopsie .dt-net-row.bad').first().click();
  const detail = page.locator('#oopsie [data-detail]');
  await expect(detail).toContainText('415 Unsupported Media Type');
  await expect(detail.locator('.dt-headers div', { hasText: 'content-type' }).last()).toContainText('text/plain');
  await detail.locator('[data-detail-tab="payload"]').click();
  await expect(detail.locator('.dt-body')).toHaveText('[object Object]');
  await detail.locator('[data-detail-tab="response"]').click();
  await expect(detail.locator('.dt-body')).toContainText('"expected": "application/json"');
  await page.locator('#oopsie .dt-seg [data-filter="script"]').click();
  await expect(page.locator('#oopsie .dt-net-row .dt-net-name')).toHaveText(['config.js', 'comms.js', 'telemetry.js', 'ui.js', 'boot.js']);
});

test('a failed request in the Console links to it in Network', async ({ page }) => {
  await boot(page);
  await page.locator('#oopsie .dt-row.kind-net .dt-src').first().click();
  await expect(page.locator('#oopsie [data-tab="network"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#oopsie .dt-net-row.selected')).toContainText('uplink');
});

test('Application: turning off the stale flag and restarting is the Principal fix, all in game', async ({ page }) => {
  await boot(page);
  await tab(page, 'application');
  await page.locator('#oopsie .dt-kv tr[data-key="station.flags"]').click();
  const value = page.locator('#oopsie [data-value]');
  await expect(value).toHaveValue(/"lowBandwidthComms": true/);
  await value.fill(JSON.stringify({ lowBandwidthComms: false, newDockingUI: false }, null, 2));
  await page.locator('#oopsie .dt-kv-editor button[type="submit"]').click();
  await expect(page.locator('#oopsie [data-hint]')).toHaveText('Saved to localStorage.');
  expect(await page.evaluate(() => localStorage.getItem('station.flags'))).toBe('{"lowBandwidthComms":false,"newDockingUI":false}');
  await restarting(page, () => page.locator('#oopsie [data-restart]').click());
  await expect(page.locator('#oopsie [data-tab="application"]')).toHaveAttribute('aria-selected', 'true');
  const report = await openPR(page);
  expect(report.quality).toBe('clean');
  expect(report.rank).toBe('Principal');
  expect(report.changes.map((c) => c.site)).toEqual(['storage:station.flags']);
});

test('Elements shows the module’s live DOM and highlights what you hover', async ({ page }) => {
  await boot(page);
  await tab(page, 'elements');
  const tree = page.locator('#oopsie [data-tree]');
  await expect(tree.locator('.dt-node').first()).toContainText('<main id="ground-link" data-status="lost">');
  await tree.locator('.dt-node', { hasText: 'class="outbox-box"' }).hover();
  await expect(page.locator('#oopsie .dt-highlight')).toBeVisible();
  await tree.locator('.dt-node', { hasText: 'class="outbox-box"' }).click();
  await expect(page.locator('#oopsie [data-crumbs]')).toHaveText('main#ground-link › div.live › section.outbox-box');
});

test('the in-game Console keeps its log across a station restart', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#oopsie .dt-row', { hasText: '[MCC 14:02:11]' })).toBeVisible({ timeout: 8000 });
  const source = await page.evaluate(() => fetch('/station/comms-uplink/ui.js').then((r) => r.text()));
  await restarting(page, () => page.evaluate((text) => window.__oopsie.saveFile('ui.js', text + '\n// note\n'), source));
  await expect(page.locator('#oopsie .dt-row.restored', { hasText: '[MCC 14:02:11]' })).toBeVisible();
  await expect(page.locator('#oopsie .dt-row:not(.restored)', { hasText: 'Station restarted with your changes to ui.js' })).toBeVisible();
});
