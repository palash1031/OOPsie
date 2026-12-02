// The duck's hints for #142: five rungs from a question to a near-answer, each
// "Show me" landing where the hint points, and long hints fitting the bubble
// without moving the rest of the incident screen. (The penalty is in
// fix-paths.spec.ts, with the grading.)
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';
import { manifest } from '../../src/puzzles/comms-uplink/manifest';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const PAGE = playUrl('comms-uplink');
const OUT_OF_HINTS = 'Quack. That’s all I’ve got. Explain it to me out loud, that usually helps.';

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

const ask = (page: Page) => page.locator('#oopsie [data-duck-ask]').click();
const bubbleText = (page: Page) => page.locator('#oopsie [data-bubble-text]');
const showMe = (page: Page) => page.locator('#oopsie [data-bubble-show]');

/** Asks until the duck has given `n` hints in all. */
async function askUntil(page: Page, n: number) {
  const count = page.locator('#oopsie [data-hint-count]');
  while (Number((await count.textContent())!.slice(1)) < n) {
    await ask(page);
  }
  await expect(bubbleText(page)).toHaveText(manifest.hints[n - 1].text);
}

test('#142 has five hints, said in order with "Hint n of 5", then the duck is out of hints', async ({ page }) => {
  expect(manifest.hints).toHaveLength(5);
  // Rung 1 asks; every later rung names a place and links to it.
  expect(manifest.hints.map((hint) => hint.show?.panel ?? null)).toEqual([null, 'network', 'network', 'sources', 'application']);

  await boot(page);
  const meta = page.locator('#oopsie [data-bubble-meta]');
  for (const [i, hint] of manifest.hints.entries()) {
    await ask(page);
    await expect(bubbleText(page)).toHaveText(hint.text);
    expect(hint.text).toMatch(/^Quack\. /);
    await expect(meta).toHaveText(`Hint ${i + 1} of 5 · added 1:00 to your time`);
    await expect(page.locator('#oopsie [data-hint-count]')).toHaveText('×' + (i + 1));
    await expect(showMe(page)).toBeVisible({ visible: Boolean(hint.show) });
  }

  const button = page.locator('#oopsie [data-duck-ask]');
  await expect(button).toBeDisabled();
  await expect(button).toContainText('Duck’s out of hints');
  // duck() in the Console still answers, but there's no sixth hint and no extra minute.
  expect(await page.evaluate(() => window.duck())).toBe('Quack.');
  await expect(bubbleText(page)).toHaveText(OUT_OF_HINTS);
  await expect(meta).toBeHidden();
  await expect(showMe(page)).toBeHidden();
  await expect(page.locator('#oopsie [data-hint-count]')).toHaveText('×5');

  // Each hint is logged to the Console once, as plain text: no link markup, no buttons.
  await page.locator('#oopsie [data-tab="console"]').click();
  for (const hint of manifest.hints) {
    const row = page.locator('#oopsie .dt-row', { hasText: hint.text });
    await expect(row).toHaveCount(1);
    await expect(row.locator('.dt-row-body')).toHaveText('🦆 ' + hint.text);
    await expect(row.locator('a, button')).toHaveCount(0);
  }
});

test('each hint’s Show me opens the place it names, found when it’s clicked', async ({ page }) => {
  await boot(page);

  // Hints 2 and 3: Network, with the newest /uplink request selected.
  for (const n of [2, 3]) {
    await askUntil(page, n);
    await expect(showMe(page)).toContainText('Network › uplink');
    await page.locator('#oopsie [data-tab="console"]').click();
    // Click and read the rows in one go, so a retry landing meanwhile can't make a newer request.
    const picked = await page.evaluate(() => {
      const root = document.querySelector('#oopsie')!.shadowRoot!;
      root.querySelector<HTMLElement>('[data-bubble-show]')!.click();
      const uplinks = [...root.querySelectorAll<HTMLElement>('.dt-net-row')].filter((row) => row.querySelector('.dt-net-name')?.textContent === 'uplink');
      return { selected: root.querySelector<HTMLElement>('.dt-net-row.selected')?.dataset.id ?? null, newest: uplinks.at(-1)?.dataset.id ?? null };
    });
    expect(picked.selected).not.toBeNull();
    expect(picked.selected).toBe(picked.newest);
    await expect(page.locator('#oopsie [data-tab="network"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#oopsie [data-detail]')).toContainText('415 Unsupported Media Type');
  }

  // Move loadConfig down three lines. The restart brings hint 3 back, Show me and all.
  const config = await page.evaluate(() => fetch('/station/comms-uplink/config.js').then((response) => response.text()));
  await restarting(page, () => page.evaluate((text) => window.__oopsie.saveFile('config.js', text), '// one\n// two\n// three\n' + config));
  await expect(bubbleText(page)).toHaveText(manifest.hints[2].text);
  await expect(showMe(page)).toContainText('Network › uplink');

  // Hint 4: Sources, config.js, on the line loadConfig starts on now (8, not 5).
  await askUntil(page, 4);
  await expect(showMe(page)).toContainText('Sources › config.js › loadConfig()');
  await showMe(page).click();
  await expect(page.locator('#oopsie [data-tab="sources"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#oopsie [data-path]')).toHaveText('config.js');
  await expect(page.locator('#oopsie .cm-activeLine')).toContainText('station.loadConfig = function loadConfig() {');
  await expect(page.locator('#oopsie .cm-lineNumbers .cm-activeLineGutter')).toHaveText('8');

  // Hint 5: Application, with station.flags open, the flag still on.
  await askUntil(page, 5);
  await expect(showMe(page)).toContainText('Application › station.flags');
  await showMe(page).click();
  await expect(page.locator('#oopsie [data-tab="application"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#oopsie .dt-kv tr[data-key="station.flags"]')).toHaveClass(/selected/);
  await expect(page.locator('#oopsie input[data-key]')).toHaveValue('station.flags');
  await expect(page.locator('#oopsie [data-value]')).toHaveValue(/"lowBandwidthComms": true/);
});

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
]) {
  test(`at ${width}×${height}, every hint fits the bubble and nothing else moves`, async ({ page }) => {
    // Reduced motion: the line and the bubble appear at once, so boxes are measured unscaled.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await boot(page);
    const layout = () =>
      page.evaluate(() => {
        const root = document.querySelector('#oopsie')!.shadowRoot!;
        const box = (selector: string) => {
          const r = root.querySelector(selector)!.getBoundingClientRect();
          return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
        };
        const bubble = root.querySelector<HTMLElement>('.bubble')!;
        return {
          fixed: { nav: box('.nav'), frame: box('.app-frame'), devtools: box('.devtools'), bottombar: box('.bottombar') },
          column: box('.station-col'),
          dock: box('.duck-dock'),
          bubble: box('.bubble'),
          parts: ['[data-bubble-text]', '[data-bubble-show]', '[data-bubble-meta]'].filter((selector) => !root.querySelector<HTMLElement>(selector)!.hidden).map(box),
          clipped: bubble.scrollHeight > bubble.clientHeight + 1 || bubble.scrollWidth > bubble.clientWidth + 1,
          pageScrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
        };
      });
    const before = await layout();
    for (const [i, hint] of manifest.hints.entries()) {
      await ask(page);
      await expect(bubbleText(page)).toHaveText(hint.text);
      const now = await layout();
      const where = `hint ${i + 1} at ${width}×${height}`;
      expect(now.clipped, where + ': bubble clips its text').toBe(false);
      expect(now.pageScrolls, where + ': page scrolls').toBe(false);
      expect(now.fixed, where + ': the rest of the screen moved').toEqual(before.fixed);
      // The whole dock sits inside the station column, and every part of the bubble inside the bubble.
      expect(now.dock.top, where).toBeGreaterThanOrEqual(now.column.top);
      expect(now.dock.bottom, where).toBeLessThanOrEqual(now.column.bottom);
      for (const part of now.parts) {
        expect(part.left, where).toBeGreaterThanOrEqual(now.bubble.left);
        expect(part.right, where).toBeLessThanOrEqual(now.bubble.right);
        expect(part.bottom, where).toBeLessThanOrEqual(now.bubble.bottom);
      }
    }
  });
}
