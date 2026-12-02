// The station you can turn, and the living sky behind every screen. Station tests
// emulate reduced motion so nothing moves unless the test moves it: no sway, no
// coasting, and the beacon sits exactly on the failing module.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrlPattern } from './helpers';

async function alarmStation(page: Page) {
  await pinToday(page); // #142's day, so Comms is the failing module
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/station');
  await expect(page.locator('#app button.callout.broken')).toContainText('Click to enter', { timeout: 8000 });
  await page.locator('#app .beacon').scrollIntoViewIfNeeded();
}

/** Where the beacon is drawn, in the station's own (viewBox) units. */
const beaconAt = (page: Page) =>
  page.locator('#app .beacon').evaluate((b) => [Number(b.getAttribute('cx')), Number(b.getAttribute('cy'))]);

/** The failing module's centre on screen: the middle of its beacon. */
async function moduleCentre(page: Page) {
  const box = (await page.locator('#app .beacon').boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Whether the point is over the failing module itself (one of its clickable faces). */
const onModule = (page: Page, x: number, y: number) =>
  page.evaluate(([px, py]) => !!document.querySelector('#app')!.shadowRoot!.elementFromPoint(px, py)?.closest('[data-hot]'), [x, y]);

test('dragging the station turns it, and so do the arrow keys', async ({ page }) => {
  await alarmStation(page);
  const start = await beaconAt(page);
  const { x, y } = await moduleCentre(page);
  await page.mouse.move(x - 160, y - 40);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => beaconAt(page)).not.toEqual(start);
  const dragged = await beaconAt(page);
  expect(Math.hypot(dragged[0] - start[0], dragged[1] - start[1])).toBeGreaterThan(20);
  await expect(page).toHaveURL(/#\/station$/);

  // The leader line and its dot follow the module: the broken module's dot sits on the beacon.
  const dot = page.locator('#app .leaders circle[fill="#FF5A5A"]');
  await expect(dot).toHaveAttribute('cx', dragged[0].toFixed(1));

  await page.locator('#app .station-svg').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => beaconAt(page)).not.toEqual(dragged);
  await expect(page).toHaveURL(/#\/station$/);
});

test('clicking the failing module itself still goes in', async ({ page }) => {
  await alarmStation(page);
  const { x, y } = await moduleCentre(page);
  expect(await onModule(page, x, y)).toBe(true);
  await page.mouse.click(x, y);
  await page.waitForURL(playUrlPattern('comms-uplink'));
});

test('a drag that ends on the module turns the station and doesn’t go in; the next click does', async ({ page }) => {
  await alarmStation(page);
  const { x, y } = await moduleCentre(page);
  expect(await onModule(page, x, y)).toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 140, y, { steps: 8 });
  await expect.poll(() => onModule(page, x, y)).toBe(false); // it turned away under the pointer
  await page.mouse.move(x, y, { steps: 8 }); // and back, so the release lands on the module again
  await expect.poll(() => onModule(page, x, y)).toBe(true);
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/#\/station$/);

  await page.mouse.click(x, y);
  await page.waitForURL(playUrlPattern('comms-uplink'));
});

test('a drag that starts on the “Click to enter” callout turns the station and doesn’t go in', async ({ page }) => {
  await alarmStation(page);
  const start = await beaconAt(page);
  const callout = page.locator('#app button.callout.broken');
  await callout.scrollIntoViewIfNeeded();
  const box = (await callout.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => beaconAt(page)).not.toEqual(start);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/#\/station$/);
});

test('the sky turns, its planets drift and spin, and everything stands still with reduced motion', async ({ page }) => {
  await page.goto('/');
  const running = (selector: string) =>
    page.locator('#app ' + selector).first().evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName));
  expect(await running('.sky')).toContain('sky-turn');
  expect(await running('.planet')).toContain('planet-cross');
  await expect(page.locator('#app .constellation')).toHaveCount(2);
  await expect(page.locator('#app .planet canvas')).toHaveCount(5);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  expect(await running('.sky')).toEqual([]);
  expect(await running('.planet')).toEqual([]);
  // At rest the near giant sits bottom left, drawn once (by the worker): hiding the planets changes that corner.
  const corner = { x: 70, y: 470, width: 120, height: 120 };
  const showPlanets = (show: boolean) =>
    page.evaluate((s) => {
      for (const p of document.querySelector('#app')!.shadowRoot!.querySelectorAll<HTMLElement>('.planet')) p.style.visibility = s ? '' : 'hidden';
    }, show);
  await showPlanets(false);
  const empty = await page.screenshot({ clip: corner });
  await showPlanets(true);
  await expect.poll(async () => (await page.screenshot({ clip: corner })).equals(empty)).toBe(false);
});
