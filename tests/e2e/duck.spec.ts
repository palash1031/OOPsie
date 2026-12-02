// The duck's acting: it talks while it says a line (and only then), yells on
// the station alarm, quacks when the station heals, and holds still for
// reduced motion. The motion itself is CSS; these check the wiring.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrl } from './helpers';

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
}

async function restarting(page: Page, action: () => Promise<unknown>) {
  const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
  await action();
  await navigated;
  await waitReady(page);
}

/** Degrees the alarm duck's lower mandible is open by, from its computed transform. */
const alarmJawAngle = () => {
  const jaw = document.querySelector('#app')!.shadowRoot!.querySelector('.alarm-side .duck-lower')!;
  const transform = getComputedStyle(jaw).transform;
  if (transform === 'none') return 0;
  const [a, b] = transform.slice(transform.indexOf('(') + 1, -1).split(',').map(Number);
  return (Math.atan2(b, a) * 180) / Math.PI;
};

test('the duck talks while it says a line, typing it out, then closes its beak', async ({ page }) => {
  await boot(page);
  const duck = page.locator('#oopsie [data-duck]');
  const text = page.locator('#oopsie [data-bubble-text]');
  await expect(duck).not.toHaveClass(/talking/);
  await page.locator('#oopsie [data-duck-ask]').click();
  await expect(duck).toHaveClass(/talking/);
  // Typed out one character at a time, but the whole line is in the DOM from the start (screen readers get it at once).
  const { chars, typed } = await text.evaluate((el) => ({ chars: [...(el.textContent ?? '')].length, typed: el.querySelectorAll('.typed').length }));
  expect(chars).toBeGreaterThan(10);
  expect(typed).toBe(chars);
  await expect(duck).not.toHaveClass(/talking/, { timeout: 6000 });
  await expect(duck.locator('.duck-lower')).toHaveCSS('transform', 'none');

  // A restart puts the last line back without saying it again.
  const line = await text.textContent();
  await restarting(page, () => page.reload());
  await expect(text).toHaveText(line!);
  await expect(duck).not.toHaveClass(/talking/);
  expect(await text.locator('.typed').count()).toBe(0);
});

test('the duck quacks when the station heals', async ({ page }) => {
  await boot(page);
  await page.evaluate((flags) => localStorage.setItem('station.flags', flags), FLAGS_OFF);
  await restarting(page, () => page.reload());
  const duck = page.locator('#oopsie [data-duck]');
  await expect(duck).toHaveClass(/quack/, { timeout: 15_000 });
  await expect(duck).toHaveClass(/talking/);
  await expect(duck.locator('svg')).toHaveAttribute('data-mood', 'happy');
  await expect(duck).not.toHaveClass(/talking|quack/, { timeout: 8000 });
});

test('the alarm duck yells: its beak opens wide, over and over', async ({ page }) => {
  await page.goto('/#/station');
  await expect(page.locator('#app .alarm-title')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#app .alarm-side svg')).toHaveAttribute('data-mood', 'panic');
  // Sample a whole yell cycle: it must get wide open and also come back nearly shut to take a breath.
  const angles: number[] = [];
  for (const end = Date.now() + 1600; Date.now() < end; ) {
    angles.push(await page.evaluate(alarmJawAngle));
    await page.waitForTimeout(20);
  }
  expect(Math.max(...angles)).toBeGreaterThan(30);
  expect(Math.min(...angles)).toBeLessThan(12);
});

test('reduced motion: the alarm duck holds a still, open-beaked yell and lines just appear', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/station');
  await expect(page.locator('#app .alarm-title')).toBeVisible({ timeout: 8000 });
  await expect.poll(() => page.evaluate(alarmJawAngle)).toBeGreaterThan(25);
  const running = () =>
    page.evaluate(() => {
      const sprite = document.querySelector('#app')!.shadowRoot!.querySelector('.alarm-side .duck-sprite')!;
      return sprite.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length;
    });
  await expect.poll(running).toBe(0);

  await boot(page);
  const duck = page.locator('#oopsie [data-duck]');
  await page.locator('#oopsie [data-duck-ask]').click();
  await expect(page.locator('#oopsie [data-bubble-meta]')).toContainText('Hint 1');
  await expect(duck).not.toHaveClass(/talking/);
  expect(await page.locator('#oopsie [data-bubble-text] .typed').count()).toBe(0);
});
