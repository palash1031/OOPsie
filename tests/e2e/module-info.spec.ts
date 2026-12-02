// Module info: once today's official shift has shipped a PR, every module on the
// station (its hull or its card) can be focused. The station turns and zooms so the
// module sits on a fixed spot on the left, the other cards dim, and a compact read
// pops in beside it. Before the round ends, during a practice run, and after a won't
// fix, only the failing module reacts, as before. Most tests emulate reduced motion,
// which stills the station and cuts straight into and out of focus, so clicks land
// where aimed; one watches the real motion.
import { expect, test, type Page } from '@playwright/test';
import { pinToday, playUrlPattern } from './helpers';

// #142 is today's incident: these tests play it on its own air date.
test.beforeEach(({ context }) => pinToday(context));

const MODULES = [
  { key: 'life', name: 'Life Support' },
  { key: 'water', name: 'Water Recycling' },
  { key: 'nav', name: 'Propulsion & Nav' },
  { key: 'comms', name: 'Comms' },
  { key: 'power', name: 'Power' },
  { key: 'airlock', name: 'Airlock & Docking' },
  { key: 'crew', name: 'Crew & Medical' },
  { key: 'cargo', name: 'Cargo' },
];

type Outcome = 'clean' | 'fixed' | 'mitigated' | 'wontfix';

/** Today's shift day, as pinned for these tests (TODAY_KEY in helpers.ts). Runs in the page, so it stays self-contained. */
const todayInPage = () => sessionStorage.getItem('oopsie:today')!;

/** Seeds today's official result in the duty record, as if the shift just ended. */
async function seedShift(page: Page, outcome: Outcome) {
  await page.goto('/');
  await page.evaluate(
    ({ outcome, today }) =>
      new Promise<void>((resolve, reject) => {
        const day = new Function('return (' + today + ')()')() as string;
        const rank = { clean: 'Principal', fixed: 'Senior', mitigated: 'Junior', wontfix: 'Fired' }[outcome];
        const record = { id: day + ':comms-uplink', day, incident: 'comms-uplink', practice: false, outcome, rank, elapsedMs: 95_000, hints: 0, report: null, at: Date.now() };
        const open = indexedDB.open('oopsie', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put([record], 'history');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    { outcome, today: todayInPage.toString() },
  );
}

/** The station after today's shift, stilled unless `motion`. */
async function doneStation(page: Page, outcome: Outcome, motion = false) {
  if (!motion) await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedShift(page, outcome);
  await page.goto('/#/station');
  await expect(page.locator('#app .panel-title')).toHaveText('Shift complete');
  // (Not scrollIntoViewIfNeeded: with motion the station bobs, so it never counts as stable.)
  await page.locator('#app .station-svg').evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
}

const info = (page: Page) => page.locator('#app [data-module-info]');
const card = (page: Page, key: string) => page.locator('#app .callout[data-key="' + key + '"]');
const station = (page: Page) => page.locator('#app .station');
const focusedKey = (page: Page) => page.evaluate(() => document.querySelector('#app')!.shadowRoot!.activeElement?.getAttribute('data-key') ?? null);

/** The three nav lights, in viewBox units: where they are says how the station is turned, zoomed and panned. */
const lights = (page: Page) =>
  page.locator('#app .lights circle').evaluateAll((ls) => ls.map((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]));
const apart = (a: number[][], b: number[][]) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
/** Waits until the frame after next, so a redraw the last input asked for has happened. */
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Turns the station with the keys, as the player might, and waits for it to be drawn there. */
async function turnIt(page: Page, ...keys: string[]) {
  const before = await lights(page);
  await page.locator('#app .station-svg').focus();
  for (const key of keys) await page.keyboard.press(key);
  await frames(page);
  const after = await lights(page);
  expect(apart(after, before)).toBeGreaterThan(5);
  return after;
}

/** Points on screen (a 20 px grid over the station) where there's only sky: no hull, card or read on top. */
const skyPoints = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('#app')!.shadowRoot!;
    const svg = root.querySelector('.station-svg')!;
    const box = svg.getBoundingClientRect();
    const out: string[] = [];
    for (let x = box.left + 10; x < box.right - 10; x += 20) {
      for (let y = box.top + 10; y < box.bottom - 10; y += 20) if (root.elementFromPoint(x, y) === svg) out.push(Math.round(x) + ',' + Math.round(y));
    }
    return out;
  });

/** The focus ring's centre, in viewBox units (it sits on the module in focus). */
const ringAt = (page: Page) => page.locator('#app .focus-ring').evaluate((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]);

/**
 * A point on screen over one of the module's own faces (`key`), or over any face
 * that doesn't react to clicks (`null`). Biggest faces first, skipping any that
 * something else covers there.
 */
const pointOn = (page: Page, key: string | null) =>
  page.evaluate((k) => {
    const root = document.querySelector('#app')!.shadowRoot!;
    const ctm = root.querySelector<SVGSVGElement>('.station-svg')!.getScreenCTM()!;
    const faces = [...root.querySelectorAll<SVGPolygonElement>(k ? '.hull [data-hot="' + k + '"]' : '.hull polygon:not([data-hot])')]
      .map((face) => {
        const pts = face.getAttribute('points')!.trim().split(' ').map((p) => p.split(',').map(Number));
        let area = 0;
        pts.forEach((p, i) => {
          const q = pts[(i + 1) % pts.length];
          area += p[0] * q[1] - q[0] * p[1];
        });
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        return { face, area: Math.abs(area), x: ctm.a * cx + ctm.c * cy + ctm.e, y: ctm.b * cx + ctm.d * cy + ctm.f };
      })
      .sort((a, b) => b.area - a.area);
    for (const f of faces) {
      const hit = root.elementFromPoint(f.x, f.y);
      if (k ? hit?.closest('[data-hot]')?.getAttribute('data-hot') === k : hit === f.face) return { x: f.x, y: f.y };
    }
    return null;
  }, key);

/**
 * How the focus on `key` sits on screen: the module's box and how much of it shows (sampled at its faces'
 * middles: is its own face on top there?), the read's box and whether it scrolls, the cards' boxes and whether
 * the module's own card is on top at its middle, and whether the page scrolls sideways.
 */
const layout = (page: Page, key: string) =>
  page.evaluate((k) => {
    const root = document.querySelector('#app')!.shadowRoot!;
    const ctm = root.querySelector<SVGSVGElement>('.station-svg')!.getScreenCTM()!;
    const onScreen = (x: number, y: number) => [ctm.a * x + ctm.c * y + ctm.e, ctm.b * x + ctm.d * y + ctm.f];
    const faces = [...root.querySelectorAll<SVGPolygonElement>('.hull [data-hot="' + k + '"]')];
    const pts = faces.flatMap((f) => f.getAttribute('points')!.trim().split(' ').map((p) => onScreen(...(p.split(',').map(Number) as [number, number]))));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    let seen = 0;
    for (const f of faces) {
      const ps = f.getAttribute('points')!.trim().split(' ').map((p) => p.split(',').map(Number));
      const [x, y] = onScreen(ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length);
      if (root.elementFromPoint(x, y)?.closest('[data-hot]')?.getAttribute('data-hot') === k) seen++;
    }
    const read = root.querySelector('[data-module-info]')!;
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const own = root.querySelector('.callout[data-key="' + k + '"]')!.getBoundingClientRect();
    const onTop = root.elementFromPoint(own.left + own.width / 2, own.top + own.height / 2)?.closest('.callout')?.getAttribute('data-key');
    return {
      module: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) },
      shown: seen / faces.length,
      read: rect(read),
      readScrolls: read.scrollHeight > read.clientHeight + 1,
      cards: [...root.querySelectorAll('.callout')].map(rect),
      ownCardOnTop: onTop === k,
      viewport: { width: innerWidth, height: innerHeight },
      sideways: document.scrollingElement!.scrollWidth > innerWidth,
    };
  }, key);

/** Today's behaviour before (or outside) a finished shift: only the failing module reacts. */
async function expectOnlyFailingModuleReacts(page: Page) {
  await expect(page.locator('#app button.callout')).toHaveCount(1);
  await expect(page.locator('#app button.callout.broken')).toContainText('Click to enter');
  await expect(page.locator('#app [data-inspect]')).toHaveCount(0);
  const hot = await page.locator('#app .hull [data-hot]').evaluateAll((faces) => [...new Set(faces.map((f) => f.getAttribute('data-hot')))]);
  expect(hot).toEqual(['comms']);
  await expect(page.locator('#app [data-caption-hint]')).toHaveCount(0);

  // Another module's card is just a label: a click goes through to the empty sky behind it.
  await card(page, 'power').click({ force: true });
  // Any face but the failing module's does nothing either.
  await page.locator('#app .station-svg').scrollIntoViewIfNeeded();
  const elsewhere = (await pointOn(page, null))!;
  expect(elsewhere).not.toBeNull();
  await page.mouse.click(elsewhere.x, elsewhere.y);
  await page.waitForTimeout(300);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect(page).toHaveURL(/#\/station$/);
}

test('before the round ends, only the failing module reacts; a practice run locks it again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/station');
  // Calm: nothing to click yet.
  await expect(page.locator('#app .panel-title')).toHaveText('All systems nominal');
  await expect(page.locator('#app .hull [data-hot]')).toHaveCount(0);
  await expect(page.locator('#app button.callout')).toHaveCount(0);
  // The page lands.
  await expect(page.locator('#app button.callout.broken')).toContainText('Click to enter', { timeout: 8000 });
  await expectOnlyFailingModuleReacts(page);

  // In progress: back on the station mid-incident.
  await page.evaluate((today) => {
    const day = new Function('return (' + today + ')()')() as string;
    sessionStorage.setItem('oopsie:session:comms-uplink', JSON.stringify({ puzzle: 'comms-uplink', day, practice: false, startedAt: Date.now() - 30_000 }));
  }, todayInPage.toString());
  await page.reload();
  await expect(page.locator('#app [data-copy]')).toHaveText('Back to the incident');
  await expectOnlyFailingModuleReacts(page);

  // After a shipped shift, a practice run is a new round: the page lands and only Comms reacts, and the
  // station comes back the way the player had it, not the focus view.
  await page.evaluate(() => sessionStorage.clear());
  await doneStation(page, 'clean');
  await expect(page.locator('#app [data-inspect]')).toHaveCount(8);
  const before = await lights(page);
  await card(page, 'water').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'water');
  await expect(station(page)).toHaveAttribute('data-focus', 'water');
  await frames(page); // drawn in focus
  await page.locator('#app [data-practice]').click();
  await expect(page.locator('#app .alarm .chip-practice')).toHaveText('Practice run, not recorded');
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect.poll(async () => apart(await lights(page), before)).toBeLessThan(0.5);
  await expectOnlyFailingModuleReacts(page);
  // The failing module still goes in.
  await page.locator('#app button.callout.broken').click();
  await page.waitForURL(playUrlPattern('comms-uplink'));
});

for (const [width, height] of [[1280, 800], [1440, 900]]) {
  test.describe(`at ${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    test('every module focuses: whole on the spot, clear of the read and the cards, and it reads right', async ({ page }) => {
      await doneStation(page, 'clean');
      await expect(page.locator('#app [data-caption-hint]')).toHaveText('Click any module to read up on it.');
      await expect(page.locator('#app button.callout[data-inspect]')).toHaveCount(8);

      for (const m of MODULES) {
        await card(page, m.key).click();
        await expect(station(page)).toHaveAttribute('data-focus', m.key);
        await frames(page); // drawn in focus
        await expect(info(page)).toHaveCount(1);
        await expect(info(page)).toHaveAttribute('data-module-info', m.key);
        await expect(info(page).locator('.mi-title')).toHaveText(m.name);
        const repaired = m.key === 'comms';
        await expect(info(page).locator('[data-mi-status]')).toHaveText(repaired ? 'Repaired today' : 'Nominal');
        await expect(info(page).locator('[data-mi-today]')).toHaveText(repaired ? 'Incident #142. You shipped the fix.' : 'No incidents. Enjoy it while it lasts.');
        await expect(info(page).locator('.mi-stat')).toHaveCount(2);
        await expect(info(page).locator('.mi-fun')).toContainText('Fun fact');
        // Its card is marked and the rest dim.
        await expect(card(page, m.key)).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#app .callout[aria-expanded="true"]')).toHaveCount(1);
        await expect(page.locator('#app .station.focusing .callout.in-focus')).toHaveCount(1);
        await expect(card(page, m.key)).toHaveClass(/in-focus/);
        await expect.poll(() => page.locator('#app .callout:not(.in-focus) .callout-head').first().evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.5);

        // Mostly in view, faces counted alike (tests/unit/focus.test.ts weighs them and leaves out the ends that
        // butt against a neighbour, which are always covered: Life Support's are the most of it).
        await expect.poll(async () => (await layout(page, m.key)).shown, { message: m.key + ' should show' }).toBeGreaterThan(0.7);
        const at = await layout(page, m.key);
        // The module, whole on screen, left of the read, and under no card.
        expect(at.module.left, m.key).toBeGreaterThanOrEqual(0);
        expect(at.module.top, m.key).toBeGreaterThanOrEqual(0);
        expect(at.module.bottom, m.key).toBeLessThanOrEqual(at.viewport.height);
        expect(at.module.right, m.key).toBeLessThan(at.read.left);
        for (const c of at.cards) {
          const overlaps = at.module.left < c.right && c.left < at.module.right && at.module.top < c.bottom && c.top < at.module.bottom;
          expect(overlaps, m.key + ' under a card').toBe(false);
        }
        // Its card in view and on top; the read in view and not scrolling; no sideways scroll.
        expect(at.ownCardOnTop, m.key + "'s card").toBe(true);
        expect(at.read.top).toBeGreaterThanOrEqual(0);
        expect(at.read.bottom).toBeLessThanOrEqual(at.viewport.height);
        expect(at.read.right).toBeLessThanOrEqual(at.viewport.width);
        expect(at.readScrolls, m.key + ' read scrolls').toBe(false);
        expect(at.sideways).toBe(false);
      }

      // The hull: each module's own faces focus it too.
      for (const m of MODULES) {
        await page.keyboard.press('Escape');
        await expect(info(page)).toHaveCount(0);
        await expect(station(page)).not.toHaveAttribute('data-focus');
        // The focus clears at once, but the stilled station redraws at rest on the next frame. Aim after that.
        await frames(page);
        const spot = await pointOn(page, m.key);
        expect(spot, m.key + ' should be visible somewhere').not.toBeNull();
        await page.mouse.click(spot!.x, spot!.y);
        await expect(station(page)).toHaveAttribute('data-focus', m.key);
        await frames(page); // drawn in focus
        await expect(info(page).locator('.mi-title')).toHaveText(m.name);
      }
      await expect(page).toHaveURL(/#\/station$/);
    });
  });
}

test('another module re-focuses straight across; closing turns back to where the player had it', async ({ page }) => {
  await doneStation(page, 'clean');
  // The player turns it first: that's where it should come back to.
  const theirs = await turnIt(page, 'ArrowRight', 'ArrowDown');

  await card(page, 'comms').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'comms');
  await frames(page); // drawn in focus
  expect(apart(await lights(page), theirs)).toBeGreaterThan(20);
  // The ring sits on the module, left of the read (which starts at 430 of 1000).
  const ringLeftOfRead = async () => (await ringAt(page))[0] < 400;
  expect(await ringLeftOfRead()).toBe(true);

  // Another module, its card or its hull: the station turns to it and the read swaps; the spot stays put.
  await card(page, 'cargo').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'cargo');
  await frames(page); // drawn in focus
  await expect(info(page)).toHaveAttribute('data-module-info', 'cargo');
  await expect(info(page)).toHaveCount(1);
  await expect(card(page, 'comms')).toHaveAttribute('aria-expanded', 'false');
  await expect(card(page, 'cargo')).toHaveAttribute('aria-expanded', 'true');
  const at = (await pointOn(page, 'power'))!;
  await page.mouse.click(at.x, at.y);
  await expect(station(page)).toHaveAttribute('data-focus', 'power');
  await frames(page); // drawn in focus
  await expect(info(page).locator('.mi-title')).toHaveText('Power');
  await expect(card(page, 'power')).toHaveAttribute('aria-expanded', 'true');
  expect(await ringLeftOfRead()).toBe(true);

  // Escape: back to the player's own angle, not to rest, with focus on the card.
  await page.keyboard.press('Escape');
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect(page.locator('#app .station.focusing')).toHaveCount(0);
  await expect.poll(async () => apart(await lights(page), theirs)).toBeLessThan(0.5);
  expect(await focusedKey(page)).toBe('power');
  await expect(page.locator('#app .callout[aria-expanded="true"]')).toHaveCount(0);
  await expect(page.locator('#app .focus-ring')).toBeHidden();
});

test('a drag mid-focus closes the read and hands the station back where it is; so do the arrow keys', async ({ page }) => {
  await doneStation(page, 'clean');
  const theirs = await lights(page);
  await card(page, 'life').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'life');
  await frames(page); // drawn in focus
  const focused = await lights(page);

  // Drag from the module in focus: the read goes, the cards light up again, and the station turns from the
  // focus view with the drag. It doesn't snap back to the player's old angle.
  const from = (await pointOn(page, 'life'))!;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 90, from.y + 10, { steps: 6 });
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await page.mouse.move(from.x + 140, from.y + 20, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(info(page)).toHaveCount(0); // the click at the end of the drag doesn't reopen it
  await expect(page.locator('#app .station.focusing')).toHaveCount(0);
  await expect(page.locator('#app .callout[aria-expanded="true"]')).toHaveCount(0);
  const after = await lights(page);
  expect(apart(after, focused)).toBeGreaterThan(5);
  expect(apart(after, theirs)).toBeGreaterThan(5);

  // A plain click focuses again; the arrow keys on the station hand it back too.
  await card(page, 'nav').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'nav');
  await frames(page); // drawn in focus
  await page.locator('#app .station-svg').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
});

test('a drag never opens the info, from the hull or from a card', async ({ page }) => {
  await doneStation(page, 'clean');
  const at = (await pointOn(page, 'life'))!;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 140, at.y + 20, { steps: 8 });
  await page.mouse.move(at.x, at.y, { steps: 8 }); // back over a module, so the release lands on one
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');

  const box = (await card(page, 'power').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 8 });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(info(page)).toHaveCount(0);

  // A plain click still does.
  await card(page, 'power').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'power');
});

test('a mitigated module still limps in its info; the rest are nominal', async ({ page }) => {
  await doneStation(page, 'mitigated');
  await expect(page.locator('#app [data-caption-hint]')).toBeVisible();
  // The failing module stays red, but it's no longer a way in.
  await expect(page.locator('#app .callout.broken[data-inspect]')).toHaveCount(1);
  await expect(page.locator('#app [data-enter]')).toHaveCount(0);
  await card(page, 'comms').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'comms');
  await frames(page); // drawn in focus
  await expect(info(page)).toHaveAttribute('data-tone', 'limping');
  await expect(info(page).locator('[data-mi-status]')).toHaveText('Still limping');
  await expect(info(page).locator('[data-mi-today]')).toHaveText('Incident #142. Mitigated, not fixed.');
  await card(page, 'crew').click();
  await expect(info(page).locator('[data-mi-status]')).toHaveText('Nominal');
  await expect(page).toHaveURL(/#\/station$/);
});

test('keyboard reaches every module; Escape and the close button close the info', async ({ page }) => {
  await doneStation(page, 'clean');
  await page.locator('#app .station-svg').focus();
  const reached: string[] = [];
  for (let i = 0; i < MODULES.length; i++) {
    await page.keyboard.press('Tab');
    reached.push((await focusedKey(page))!);
  }
  expect([...reached].sort()).toEqual(MODULES.map((m) => m.key).sort());

  // Enter focuses the module and moves keyboard focus into its read.
  const last = reached[reached.length - 1];
  await page.keyboard.press('Enter');
  await expect(station(page)).toHaveAttribute('data-focus', last);
  await frames(page); // drawn in focus
  await expect(info(page)).toHaveAttribute('data-module-info', last);
  await expect(info(page)).toHaveAttribute('role', 'dialog');
  expect(await page.evaluate(() => !!document.querySelector('#app')!.shadowRoot!.activeElement?.closest('[data-module-info]'))).toBe(true);
  // Dimmed cards stay in the tab order: Tab from the read still reaches another module, and Enter re-focuses.
  await page.keyboard.press('Shift+Tab');
  const other = (await focusedKey(page))!;
  expect(MODULES.map((m) => m.key)).toContain(other);
  await page.keyboard.press('Enter');
  await expect(station(page)).toHaveAttribute('data-focus', other);
  await frames(page); // drawn in focus

  // Escape closes it and hands focus back to the card.
  await page.keyboard.press('Escape');
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  expect(await focusedKey(page)).toBe(other);
  await expect(card(page, other)).toHaveAttribute('aria-expanded', 'false');

  // So does the close button.
  await card(page, 'water').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'water');
  await info(page).locator('[data-mi-close]').click();
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect(card(page, 'water')).toHaveAttribute('aria-expanded', 'false');
  expect(await focusedKey(page)).toBe('water');

  // The menu button, from the keyboard too, closes the read and opens the menu; Escape there closes just the menu.
  await card(page, 'nav').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'nav');
  await page.locator('#app [data-menu-open]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#app .drawer-layer')).toBeVisible();
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await page.keyboard.press('Escape');
  await expect(page.locator('#app .drawer-layer')).toBeHidden();
});

test('one click anywhere else closes it; not in the read; another module re-focuses; buttons still work', async ({ page }) => {
  await doneStation(page, 'clean');
  const atRest = await lights(page);

  // Inside the read: stays open.
  await card(page, 'comms').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'comms');
  await frames(page); // drawn in focus
  await info(page).locator('.mi-does').click();
  await info(page).locator('.mi-stat').first().click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'comms');

  // Another module, a dimmed card or its hull: focuses that one instead of closing.
  await card(page, 'crew').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'crew');
  await frames(page); // drawn in focus
  await expect(info(page)).toHaveAttribute('data-module-info', 'crew');
  const hull = (await pointOn(page, 'airlock'))!;
  await page.mouse.click(hull.x, hull.y);
  await expect(station(page)).toHaveAttribute('data-focus', 'airlock');
  await frames(page); // drawn in focus
  await expect(info(page)).toHaveAttribute('data-module-info', 'airlock');

  // Empty space beside the station: one click closes it, and the station turns back.
  const viewport = page.viewportSize()!;
  await page.mouse.click(viewport.width - 12, viewport.height / 2);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect(page.locator('#app .callout[aria-expanded="true"]')).toHaveCount(0);
  await expect.poll(async () => apart(await lights(page), atRest)).toBeLessThan(0.5);

  // A dimmed part of the station that isn't a module (the truss, a radiator): closes it too.
  await card(page, 'water').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'water');
  await frames(page); // drawn in focus
  const truss = (await pointOn(page, null))!;
  await page.mouse.click(truss.x, truss.y);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');

  // A press that turns into a drag off the station isn't a click: it doesn't close it.
  await card(page, 'cargo').click();
  await page.mouse.move(viewport.width - 12, viewport.height / 2);
  await page.mouse.down();
  await page.mouse.move(viewport.width - 12, viewport.height / 2 - 40, { steps: 4 });
  await page.mouse.up();
  await expect(info(page)).toHaveAttribute('data-module-info', 'cargo');

  // See the debrief: closes the read and still goes to the debrief. (When the page changes, the focus is
  // already let go and no card is marked: tearing the screen down alone would leave both as they were.)
  await page.evaluate(() => {
    const w = window as unknown as { readOpenAtNav: string };
    w.readOpenAtNav = 'not yet';
    addEventListener('hashchange', () => {
      const root = document.querySelector('#app')!.shadowRoot!;
      w.readOpenAtNav = String(!!root.querySelector('.station[data-focus]') || !!root.querySelector('.callout[aria-expanded="true"]'));
    }, { once: true });
  });
  await page.locator('#app [data-debrief]').click();
  await page.waitForURL(/#\/debrief\//);
  await expect.poll(() => page.evaluate(() => (window as unknown as { readOpenAtNav: string }).readOpenAtNav)).toBe('false');
});

test('a double-click on the sky closes the read on its first click and sets the station straight on its second', async ({ page }) => {
  await doneStation(page, 'clean');
  const atRest = await lights(page);
  const theirs = await turnIt(page, 'ArrowLeft', 'ArrowLeft', 'ArrowUp');
  const skyThere = new Set(await skyPoints(page));
  await card(page, 'power').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'power');
  await frames(page); // drawn in focus
  // Sky both in focus and where the player had it, so neither click lands on a module.
  const spot = (await skyPoints(page)).find((p) => skyThere.has(p))!;
  expect(spot).toBeTruthy();
  const [x, y] = spot.split(',').map(Number);

  // One click: closed, back to the player's angle.
  await page.mouse.click(x, y);
  await expect(info(page)).toHaveCount(0);
  await expect.poll(async () => apart(await lights(page), theirs)).toBeLessThan(0.5);

  // A double-click: the first click closes it, the second sets the station straight.
  await card(page, 'power').click();
  await expect(station(page)).toHaveAttribute('data-focus', 'power');
  await frames(page); // drawn in focus
  await page.mouse.dblclick(x, y);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect.poll(async () => apart(await lights(page), atRest)).toBeLessThan(0.5);
});

test('reduced motion cuts straight to the focused view and back', async ({ page }) => {
  await doneStation(page, 'clean');
  const theirs = await lights(page);
  await card(page, 'power').click();
  // Within a couple of frames it's there, and it stays there: no turn in between.
  await frames(page);
  const first = await lights(page);
  const ring = await ringAt(page);
  expect(await info(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
  await page.waitForTimeout(500);
  expect(apart(await lights(page), first)).toBe(0);
  expect(apart([await ringAt(page)], [ring])).toBe(0);
  // And straight back.
  await page.keyboard.press('Escape');
  await frames(page);
  expect(apart(await lights(page), theirs)).toBeLessThan(0.5);
});

test('with motion, the station turns into focus, the read pops in as it lands, and it turns back on close', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await doneStation(page, 'clean', true);
  await card(page, 'cargo').click({ force: true }); // the station bobs, so its cards never hold still
  await expect(station(page)).toHaveAttribute('data-focus', 'cargo');
  await frames(page); // drawn in focus
  // Early on: still turning, the read not shown yet.
  await page.waitForTimeout(150);
  const early = await ringAt(page);
  expect(await info(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.2);
  // Then it lands, the read is in, and it holds still: the sway stops while the player reads.
  await page.waitForTimeout(1200);
  const landed = await ringAt(page);
  expect(apart([landed], [early])).toBeGreaterThan(10);
  expect(await info(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
  const held = await lights(page);
  await page.waitForTimeout(400);
  expect(apart(await lights(page), held)).toBe(0);

  // Close: the read goes, the station turns back and sways again.
  await page.keyboard.press('Escape');
  await expect(info(page)).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(page.locator('#app .station.focusing')).toHaveCount(0);
  const back = await lights(page);
  expect(apart(back, held)).toBeGreaterThan(20);
  await expect.poll(async () => apart(await lights(page), back), { timeout: 4000 }).toBeGreaterThan(0.3);
});

test('after a won’t fix, the modules stay locked', async ({ page }) => {
  await doneStation(page, 'wontfix');
  await expect(page.locator('#app .panel-sub')).toContainText('closed as won’t fix, ranked Fired');
  await expect(page.locator('#app [data-inspect]')).toHaveCount(0);
  await expect(page.locator('#app button.callout')).toHaveCount(0);
  await expect(page.locator('#app .hull [data-hot]')).toHaveCount(0);
  await expect(page.locator('#app [data-caption-hint]')).toHaveCount(0);
  await card(page, 'comms').click({ force: true });
  await card(page, 'cargo').click({ force: true });
  const elsewhere = (await pointOn(page, null))!;
  await page.mouse.click(elsewhere.x, elsewhere.y);
  await page.waitForTimeout(300);
  await expect(info(page)).toHaveCount(0);
  await expect(station(page)).not.toHaveAttribute('data-focus');
  await expect(page).toHaveURL(/#\/station$/);
});
