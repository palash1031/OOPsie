// The in-game DevTools point at what you'd otherwise miss: failed requests below
// the fold in Network (a red pill, and a count on the tab), new Console output
// while you're scrolled up, and what to do first in a panel that's waiting for a
// pick. Nothing here names an endpoint or a key: the cues are generic.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const PAGE = playUrl('comms-uplink');

async function boot(page: Page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__oopsie?.ready === true);
  await page.waitForFunction(() => window.station.comms.lastStatus === 415);
}

/** One more round of the station's retries, now (the station does this every 6 s on its own). */
const retry = (page: Page, times = 1) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await window.station.comms.flush();
  }, times);

const tab = (page: Page, name: string) => page.locator('#oopsie [data-tab="' + name + '"]').click();
const cue = (page: Page) => page.locator('#oopsie [data-net-alarm]');
const rows = (page: Page) => page.locator('#oopsie .dt-net-rows');
const idOf = async (row: ReturnType<Page['locator']>) => Number(await row.getAttribute('data-id'));

test.describe('at a short laptop size', () => {
  test.use({ viewport: { width: 1280, height: 640 } });

  test('Network: failed requests below the fold raise a red cue that takes you to the newest', async ({ page }) => {
    await boot(page);
    await retry(page, 2);
    await tab(page, 'network');

    // The tab counts failures in red, and says so in words to screen readers.
    const networkTab = page.locator('#oopsie [data-tab="network"]');
    await expect(networkTab.locator('[data-network-badge]')).toHaveClass(/error/);
    await expect(networkTab.locator('[data-network-badge]')).toHaveText(/^\d+$/);
    await expect(networkTab).toHaveAccessibleName(/^Network, \d+ failed requests$/);
    await expect(page.locator('#oopsie [data-tab="console"]')).toHaveAccessibleName(/^Console, \d+ errors?, \d+ warnings?$/);

    // Some failures are below the fold: the cue is a real button, solid red and pulsing.
    const button = page.getByRole('button', { name: /^\d+ failed requests? below\. Show the newest\.$/ });
    await expect(button).toBeVisible();
    await expect(cue(page)).toHaveClass(/fresh/);
    await expect(cue(page)).toHaveText(/^\d+ failed requests?$/);
    expect(await cue(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('dt-alarm');
    const newestBefore = Math.max(...(await page.locator('#oopsie .dt-net-row.bad').evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.id)))));

    // Keyboard: focus it, press Enter. The newest failure is selected, in view, focused, and open.
    await button.focus();
    await page.keyboard.press('Enter');
    const selected = page.locator('#oopsie .dt-net-row.selected');
    await expect(selected).toHaveClass(/bad/);
    expect(await idOf(selected)).toBeGreaterThanOrEqual(newestBefore);
    await expect(selected).toBeInViewport();
    await expect(selected).toBeFocused();
    await expect(page.locator('#oopsie [data-detail]')).toContainText('415 Unsupported Media Type');

    // Once you've opened one, its retries piling up below get a quiet cue, not an alarm.
    await retry(page);
    await expect(cue(page)).toBeVisible();
    await expect(cue(page)).not.toHaveClass(/fresh/);
    expect(await cue(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  });

  test('Network: after a fix and a restart, failures from before it don’t raise the alarm', async ({ page }) => {
    await boot(page);
    await retry(page, 2);
    await tab(page, 'network');
    await expect(cue(page)).toBeVisible();
    // Fix it in stored data, then restart the station (a reload, as the Application panel does).
    await page.evaluate(() => localStorage.setItem('station.flags', JSON.stringify({ lowBandwidthComms: false, newDockingUI: false })));
    await page.reload();
    await page.waitForFunction(() => window.__oopsie?.ready === true);
    await page.waitForFunction(() => window.station.comms.lastStatus === 200);
    await expect(page.locator('#oopsie [data-tab="network"]')).toHaveAttribute('aria-selected', 'true');
    // The old failures are still in the log (dimmed, like Chrome's "Preserve log"), below the fold...
    await expect(page.locator('#oopsie .dt-net-row.bad.restored').first()).toBeAttached();
    expect(await rows(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    // ...but nothing is failing now, so there's no badge and no cue.
    await page.waitForTimeout(300);
    await expect(page.locator('#oopsie [data-network-badge]')).toBeHidden();
    await expect(cue(page)).toBeHidden();
  });

  test('Network: the cue calms down once you scroll to the failures yourself', async ({ page }) => {
    await boot(page);
    await retry(page, 2);
    await tab(page, 'network');
    await expect(cue(page)).toHaveClass(/fresh/);
    await rows(page).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await expect(cue(page)).toBeHidden();
    await rows(page).evaluate((el) => el.scrollTo({ top: 0 }));
    await expect(cue(page)).toBeVisible();
    await expect(cue(page)).not.toHaveClass(/fresh/);
  });
});

test('Network: the list fills the panel until you pick a request, and gets it back when you close it', async ({ page }) => {
  await boot(page);
  await tab(page, 'network');
  const hint = page.locator('#oopsie .dt-net-hint');
  await expect(hint).toHaveText('Select a request to see its headers, payload and response.');
  const full = (await rows(page).boundingBox())!.height;

  const first = page.locator('#oopsie .dt-net-row').first();
  const id = await first.getAttribute('data-id');
  await first.click();
  await expect(hint).toBeHidden();
  await expect(page.locator('#oopsie .dt-subtabs [role="tab"][aria-selected="true"]')).toHaveText('Headers');
  expect((await rows(page).boundingBox())!.height).toBeLessThan(full * 0.6);

  await page.getByRole('button', { name: 'Close request details' }).click();
  await expect(hint).toBeVisible();
  await expect(page.locator('#oopsie .dt-net-row.selected')).toHaveCount(0);
  expect((await rows(page).boundingBox())!.height).toBeCloseTo(full, -1);
  await expect(page.locator('#oopsie .dt-net-row[data-id="' + id + '"]')).toBeFocused();
});

test('Network: up and down walk the request list from the keyboard', async ({ page }) => {
  await boot(page);
  await tab(page, 'network');
  const first = page.locator('#oopsie .dt-net-row').first();
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveClass(/selected/);
  await page.keyboard.press('ArrowDown');
  const second = page.locator('#oopsie .dt-net-row').nth(1);
  await expect(second).toHaveClass(/selected/);
  await expect(second).toBeFocused();
  // New requests re-render the list; focus stays on the row you're on.
  await retry(page);
  await expect(page.locator('#oopsie .dt-net-row').nth(1)).toBeFocused();
});

test('Network: failures hidden by the type filter are called out too', async ({ page }) => {
  await boot(page);
  await tab(page, 'network');
  await page.locator('#oopsie .dt-seg [data-filter="script"]').click();
  await expect(cue(page)).toBeVisible();
  await expect(cue(page)).toHaveText(/^\d+ failed requests? hidden by filter$/);
  await expect(cue(page)).toHaveAccessibleName(/hidden by the type filter\. Show the newest\.$/);
  await cue(page).click();
  await expect(page.locator('#oopsie .dt-seg [data-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#oopsie .dt-net-row.selected')).toHaveClass(/bad/);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 640 } });

  test('the Network cue still shows, but doesn’t pulse', async ({ page }) => {
    await boot(page);
    await retry(page, 2);
    await tab(page, 'network');
    await expect(cue(page)).toBeVisible();
    await expect(cue(page)).toHaveClass(/fresh/);
    expect(await cue(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await cue(page).evaluate((el) => el.getAnimations().length)).toBe(0);
    await cue(page).click();
    await expect(page.locator('#oopsie .dt-net-row.selected')).toBeInViewport();
  });
});

test('after a restart, a failed request kept in the Console still opens that request in Network', async ({ page }) => {
  await boot(page);
  await retry(page);
  const source = await page.evaluate(() => fetch('/station/comms-uplink/ui.js').then((r) => r.text()));
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await page.evaluate((text) => window.__oopsie.saveFile('ui.js', text + '\n// note\n'), source);
  await navigated;
  await page.waitForFunction(() => window.__oopsie?.ready === true);
  await page.locator('#oopsie .dt-row.kind-net.restored .dt-src').first().click();
  await expect(page.locator('#oopsie [data-tab="network"]')).toHaveAttribute('aria-selected', 'true');
  const selected = page.locator('#oopsie .dt-net-row.selected');
  await expect(selected).toHaveClass(/restored/);
  await expect(selected).toHaveClass(/bad/);
  await expect(selected).toContainText('uplink');
  await expect(page.locator('#oopsie [data-detail]')).toContainText('415 Unsupported Media Type');
});

test('Console: new output while you’re scrolled up gets a “jump to latest” pill', async ({ page }) => {
  await boot(page);
  await retry(page, 3);
  const log = page.locator('#oopsie [data-log]');
  const jump = page.locator('#oopsie [data-jump]');
  await expect(jump).toBeHidden();
  await log.evaluate((el) => (el.scrollTop = 0));
  await retry(page);
  await expect(jump).toBeVisible();
  await expect(jump).toHaveText(/^\d+ new messages?$/);
  await expect(page.getByRole('button', { name: /^\d+ new messages? below\. Jump to the latest\.$/ })).toBeVisible();
  // The log stayed where you were reading.
  expect(await log.evaluate((el) => el.scrollTop)).toBe(0);

  await jump.click();
  await expect(jump).toBeHidden();
  await expect.poll(() => log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(40);
  await expect(page.locator('#oopsie .dt-prompt textarea')).toBeFocused();
});

test('Application says what to do first, until you pick a key', async ({ page }) => {
  await boot(page);
  await tab(page, 'application');
  const hint = page.locator('#oopsie .dt-pane-hint');
  await expect(hint).toHaveText('Select a key to see and edit its value.');
  await page.locator('#oopsie .dt-kv tr[data-key]').first().click();
  await expect(hint).toBeHidden();
  await expect(page.locator('#oopsie .dt-kv-editor')).toBeVisible();
});
