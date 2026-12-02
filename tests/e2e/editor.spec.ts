// The Sources editor: a selection you can see, and the diff against the file
// as it shipped (gutter bars, the change inline with the exact words lit up,
// Revert), plus the same word-level highlights in the PR review.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const PAGE = playUrl('comms-uplink');
// Tall enough to see all of config.js without scrolling.
test.use({ viewport: { width: 1440, height: 900 } });
const BROKEN = "config.comms.encoding = 'text';";
const FIXED = "config.comms.encoding = 'json';";

async function waitReady(page: Page) {
  await page.waitForFunction(() => window.__oopsie?.ready === true);
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PAGE);
  await waitReady(page);
  await page.waitForFunction(() => window.station.comms.lastStatus === 415);
  return errors;
}

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

async function openFile(page: Page, file: string) {
  await page.locator('#oopsie [data-tab="sources"]').click();
  await page.locator('#oopsie .file[data-file="' + file + '"]').click();
  await page.locator('#oopsie .cm-line').first().waitFor();
}

const codeLine = (page: Page, text: string) => page.locator('#oopsie .cm-line', { hasText: text });

/** Types the Clean fix for #142 the way a player would: 'text' → 'json'. */
async function typeFix(page: Page) {
  await codeLine(page, BROKEN).click();
  await page.keyboard.press('End');
  for (let i = 0; i < "'text';".length; i++) await page.keyboard.press('Backspace');
  await page.keyboard.type("'json';");
}

/** Where a word sits on screen, inside the given line. */
async function wordBox(line: Locator, word: string) {
  return line.evaluate((el, w) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent!.indexOf(w);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + w.length);
      const r = range.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }
    throw new Error('No "' + w + '" in the line');
  }, word);
}

/** The average colour of a screen region, as the player sees it (text and all). */
async function averageColor(page: Page, box: { x: number; y: number; width: number; height: number }) {
  const png = await page.screenshot({ clip: box });
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += pixels[i + c];
    const n = pixels.length / 4;
    return { r: sum[0] / n, g: sum[1] / n, b: sum[2] / n };
  }, png.toString('base64'));
}

test('a selection shows: a double-clicked word and a drag across lines, focused and not', async ({ page }) => {
  await boot(page);
  await openFile(page, 'config.js');
  const line = codeLine(page, BROKEN);
  await line.scrollIntoViewIfNeeded();
  const box = await wordBox(line, 'encoding');

  // The same word with the cursor on its line but nothing selected: the baseline.
  await page.mouse.click(box.x + box.width + 30, box.y + box.height / 2);
  const plain = await averageColor(page, box);

  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#oopsie .cm-selectionBackground')).toHaveCount(1);
  const focused = await averageColor(page, box);
  // Blue rises well above the unselected line: the selection is drawn, not hidden under the active line.
  expect(focused.b - plain.b).toBeGreaterThan(30);

  await page.locator('#oopsie .tree-folder').click();
  await expect(page.locator('#oopsie .cm-editor')).not.toHaveClass(/cm-focused/);
  const blurred = await averageColor(page, box);
  // Still visible when the editor loses focus, but dimmer, like VS Code's inactive selection.
  // (The old opaque active line gave ~17 here and ~17 focused; this design gives ~40 and ~75.)
  expect(blurred.b - plain.b).toBeGreaterThan(25);
  expect(blurred.b).toBeLessThan(focused.b);

  // A drag from line 3 into line 7: every line in it shows the selection, including the one with the cursor.
  const lines = page.locator('#oopsie .cm-line');
  const from = (await lines.nth(2).boundingBox())!;
  const to = (await lines.nth(6).boundingBox())!;
  const lastLineText = await wordBox(lines.nth(6), 'comms');
  const before = await averageColor(page, lastLineText);
  await page.mouse.move(from.x + 4, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(lastLineText.x + lastLineText.width + 4, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(lines.nth(6)).toHaveClass(/cm-activeLine/);
  const dragged = await averageColor(page, lastLineText);
  expect(dragged.b - before.b).toBeGreaterThan(30);
});

test('an edit puts a bar in the gutter: blue modified, green added, a red wedge for deleted lines', async ({ page }) => {
  const errors = await boot(page);
  await openFile(page, 'config.js');
  const gutter = page.locator('#oopsie .cm-diff-gutter');
  await expect(gutter.locator('.cm-diff-bar')).toHaveCount(0);
  await expect(page.locator('#oopsie [data-diff-stat]')).toHaveText('');

  await typeFix(page);
  await expect(gutter.locator('.cm-diff-modified')).toHaveCount(1);
  await expect(page.locator('#oopsie [data-diff-stat]')).toHaveText('+1−1');
  await expect(page.locator('#oopsie .file[data-file="config.js"]')).toHaveClass(/changed/);

  await codeLine(page, 'retries: Infinity,').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('timeoutMs: 5000,');
  await expect(gutter.locator('.cm-diff-added')).toHaveCount(1);

  await codeLine(page, '// Every module reads').click();
  await page.keyboard.press('ControlOrMeta+Shift+K');
  await expect(gutter.locator('.cm-diff-deleted')).toHaveCount(1);
  await expect(page.locator('#oopsie [data-diff-stat]')).toHaveText('+2−2');
  expect(errors).toEqual([]);
});

test('the change shows inline: the original line in red with the changed token lit up', async ({ page }) => {
  const errors = await boot(page);
  await openFile(page, 'config.js');
  await typeFix(page);

  // Click the bar to open that change.
  await page.locator('#oopsie .cm-diff-gutter .cm-diff-has').click();
  const chunk = page.locator('#oopsie .cm-diff-chunk');
  await expect(chunk).toHaveCount(1);
  await expect(chunk.locator('.cm-diff-old-line')).toHaveText(BROKEN);
  await expect(chunk.locator('.cm-diff-word-del')).toHaveText('text');
  await expect(page.locator('#oopsie .cm-diff-ins')).toContainText(FIXED);
  await expect(page.locator('#oopsie .cm-diff-word-ins')).toHaveText('json');
  // The original line is drawn by the diff, not part of the document.
  await expect(codeLine(page, BROKEN)).toHaveCount(0);

  // Escape (or the ×) closes it; the bar stays.
  await page.keyboard.press('Escape');
  await expect(chunk).toHaveCount(0);
  await expect(page.locator('#oopsie .cm-diff-modified')).toHaveCount(1);

  // "Changes" in the toolbar shows every change inline, and stays on across files.
  const toggle = page.locator('#oopsie [data-diff]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(chunk).toHaveCount(1);
  await expect(chunk.locator('[data-diff-action="close"]')).toHaveCount(0);
  await page.locator('#oopsie .file[data-file="comms.js"]').click();
  await expect(page.locator('#oopsie [data-path]')).toHaveText('comms.js');
  await expect(chunk).toHaveCount(0);
  await page.locator('#oopsie .file[data-file="config.js"]').click();
  await expect(chunk).toHaveCount(1);
  await toggle.click();
  await expect(chunk).toHaveCount(0);

  // Grading doesn't see any of this: the draft is still exactly what was typed.
  await expect.poll(() => page.evaluate(() => window.__oopsie.session()!.drafts['config.js'])).toContain(FIXED);
  expect(errors).toEqual([]);
});

test('Revert puts the original back as an ordinary edit: undoable, and a draft until saved', async ({ page }) => {
  await boot(page);
  await openFile(page, 'config.js');
  await typeFix(page);
  await restarting(page, () => page.keyboard.press('ControlOrMeta+s'));
  await expect(page.locator('#oopsie .file[data-file="config.js"] .mark')).toHaveText('M');

  // After the restart the saved edit still differs from the original, so its bar is back.
  await expect(page.locator('#oopsie .cm-diff-modified')).toHaveCount(1);
  await page.locator('#oopsie .cm-diff-gutter .cm-diff-has').click();
  await page.locator('#oopsie .cm-diff-chunk [data-diff-action="revert"]').click();

  await expect(codeLine(page, BROKEN)).toHaveCount(1);
  await expect(codeLine(page, FIXED)).toHaveCount(0);
  await expect(page.locator('#oopsie .cm-diff-bar')).toHaveCount(0);
  await expect(page.locator('#oopsie .cm-diff-chunk')).toHaveCount(0);
  // Unsaved: the saved edit still stands until you save again.
  await expect(page.locator('#oopsie .file[data-file="config.js"] .mark')).toHaveText('●');
  await expect(page.locator('#oopsie .file[data-file="config.js"]')).not.toHaveClass(/changed/);
  const session = () => page.evaluate(() => window.__oopsie.session()!);
  await expect.poll(async () => (await session()).drafts['config.js']).toContain(BROKEN);
  expect((await session()).edits['config.js']).toContain(FIXED);

  // ⌘Z brings the change back.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(codeLine(page, FIXED)).toHaveCount(1);
  await expect(page.locator('#oopsie .file[data-file="config.js"] .mark')).toHaveText('M');
});

test('the PR review lights up the same changed token', async ({ page }) => {
  await boot(page);
  await openFile(page, 'config.js');
  await typeFix(page);
  await restarting(page, () => page.keyboard.press('ControlOrMeta+s'));
  await page.waitForFunction(() => window.__oopsie.mitigated(), null, { timeout: 15_000 });
  await restarting(page, () => page.locator('#oopsie [data-pr]').click());
  const report = await page.evaluate(() => window.__oopsie.result());
  expect(report.quality).toBe('clean');
  const diff = page.locator('#oopsie .review-screen .diff-box').first();
  await expect(diff.locator('.diff-line.del .diff-word')).toHaveText('text');
  await expect(diff.locator('.diff-line.add .diff-word')).toHaveText('json');
  await expect(diff.locator('.diff-line.del')).toContainText(BROKEN);
});
