// The station you can turn any way, and the living sky behind every screen. Station
// tests emulate reduced motion so nothing moves unless the test moves it: no sway,
// no coasting, and the beacon sits exactly on the failing module.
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

const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The red and green nav lights at the wing tips, in viewBox units. */
const navLights = (page: Page) =>
  page.locator('#app .lights circle').evaluateAll((lights) => lights.slice(0, 2).map((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]));

/** Which way the wings point on screen, from the red light to the green one: degrees clockwise from the right. */
async function wingAngle(page: Page) {
  const [red, green] = await navLights(page);
  return (Math.atan2(green[1] - red[1], green[0] - red[0]) * 180) / Math.PI;
}
/** a - b, folded into -180..180. */
const turnedBy = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

/** How far below the station's centre (y 298) its top, the truss between the nav lights, is drawn. Negative while it's the right way up. */
async function topBelowCentre(page: Page) {
  const [red, green] = await navLights(page);
  return (red[1] + green[1]) / 2 - 298;
}

/** A point in the station's own (viewBox) units, on the page. */
async function onPage(page: Page, vx: number, vy: number) {
  const box = (await page.locator('#app .station-svg').boundingBox())!;
  return { x: box.x + (box.width * vx) / 1000, y: box.y + (box.height * vy) / 560, unit: box.width / 1000 };
}

test('dragging the station turns it, and so do the arrow keys', async ({ page }) => {
  await alarmStation(page);
  const start = await beaconAt(page);
  const { x, y } = await moduleCentre(page);
  // Leftward: a sideways drag turns it about the screen's vertical axis. Dragged right from rest, Comms would
  // swing round the back at about the same x; dragged left it swings across the front.
  await page.mouse.move(x + 40, y - 40);
  await page.mouse.down();
  await page.mouse.move(x - 160, y, { steps: 10 });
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
  await page.mouse.move(x - 140, y, { steps: 8 }); // leftward, so Comms swings away across the front (see above)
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

test('the arrow keys turn it right over, Q and E roll it, and Home sets it straight', async ({ page }) => {
  await alarmStation(page);
  const rest = await beaconAt(page);
  const restWings = await wingAngle(page);
  expect(await topBelowCentre(page)).toBeLessThan(-40); // the right way up
  await page.locator('#app .station-svg').focus();

  // Tipped 180° toward you: upside down. The old tilt stopped at 50°.
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await expect.poll(() => topBelowCentre(page)).toBeGreaterThan(20);
  await page.keyboard.press('Home');
  await expect.poll(async () => near(await beaconAt(page), rest)).toBeLessThan(0.2);

  // Rolling turns the whole picture about the station's centre.
  for (let i = 0; i < 6; i++) await page.keyboard.press('q');
  await expect.poll(async () => turnedBy(await wingAngle(page), restWings)).toBeCloseTo(-90, 0); // a quarter turn anticlockwise
  for (let i = 0; i < 3; i++) await page.keyboard.press('e');
  await expect.poll(async () => turnedBy(await wingAngle(page), restWings)).toBeCloseTo(-45, 0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(async () => near(await beaconAt(page), rest)).toBeLessThan(0.2);
  await expect(page).toHaveURL(/#\/station$/);
});

test('dragging tips it right over, and twisting round the edge rolls it', async ({ page }) => {
  await alarmStation(page);
  const restWings = await wingAngle(page);
  const c = await onPage(page, 500, 298); // the station's centre: it turns about this point

  // Straight down through the middle, a long way: over the top, well past the old 50° limit.
  await page.mouse.move(c.x, c.y - 160 * c.unit);
  await page.mouse.down();
  await page.mouse.move(c.x, c.y + 160 * c.unit, { steps: 16 });
  await page.mouse.up();
  await expect.poll(() => topBelowCentre(page)).toBeGreaterThan(15);
  await expect(page).toHaveURL(/#\/station$/);

  // Back to rest, then round an arc far out from the centre, 40° clockwise: it rolls with the pointer.
  await page.locator('#app .station-svg').focus();
  await page.keyboard.press('Home');
  await expect.poll(async () => Math.abs(turnedBy(await wingAngle(page), restWings))).toBeLessThan(0.5);
  const arc = (deg: number) => ({ x: c.x + 330 * c.unit * Math.cos((deg * Math.PI) / 180), y: c.y + 330 * c.unit * Math.sin((deg * Math.PI) / 180) });
  await page.mouse.move(arc(-20).x, arc(-20).y);
  await page.mouse.down();
  for (let deg = -18; deg <= 20; deg += 2) await page.mouse.move(arc(deg).x, arc(deg).y);
  await page.mouse.up();
  const rolled = turnedBy(await wingAngle(page), restWings);
  expect(rolled).toBeGreaterThan(34);
  expect(rolled).toBeLessThan(46);
  await expect(page).toHaveURL(/#\/station$/);
});

test('a double-click sets it straight after a tumble: at once with reduced motion, eased without', async ({ page }) => {
  await alarmStation(page);
  const rest = await beaconAt(page);
  const { x, y } = await moduleCentre(page);
  await page.mouse.move(x - 60, y - 60);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 80, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => near(await beaconAt(page), rest)).toBeGreaterThan(20);
  await page.waitForTimeout(400); // a double-click, not the end of the drag
  const empty = await onPage(page, 30, 300); // open space left of the station
  await page.mouse.dblclick(empty.x, empty.y);
  await expect.poll(async () => near(await beaconAt(page), rest)).toBeLessThan(0.2);
  await expect(page).toHaveURL(/#\/station$/);

  // With motion it eases there: partway after a moment, then at rest (give or take the sway, which starts again from nothing).
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await expect(page.locator('#app button.callout.broken')).toContainText('Click to enter', { timeout: 8000 });
  await page.locator('#app .station-svg').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(1200);
  const tumbled = await beaconAt(page);
  expect(near(tumbled, rest)).toBeGreaterThan(40);
  const spot = await onPage(page, 30, 300);
  await page.mouse.dblclick(spot.x, spot.y);
  await page.waitForTimeout(60);
  const partway = await beaconAt(page);
  expect(near(partway, tumbled)).toBeGreaterThan(2);
  expect(near(partway, rest)).toBeGreaterThan(2);
  await expect.poll(async () => near(await beaconAt(page), rest), { intervals: [100], timeout: 4000 }).toBeLessThan(4);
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
