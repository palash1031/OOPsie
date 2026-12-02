// Module info: once today's official shift has shipped a PR, every module on the
// station (its hull or its card) opens a short read about it. Before the round
// ends, during a practice run, and after a won't fix, only the failing module
// reacts, as before. Reduced motion stills the station so clicks land where aimed.
import { expect, test, type Page } from '@playwright/test';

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

/** Today's shift day (it starts at 09:00), as the game stores it. */
const todayInPage = () => {
  const d = new Date();
  if (d.getHours() < 9) d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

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

/** The station after today's shift, stilled. */
async function doneStation(page: Page, outcome: Outcome) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedShift(page, outcome);
  await page.goto('/#/station');
  await expect(page.locator('#app .panel-title')).toHaveText('Shift complete');
  await page.locator('#app .station-svg').scrollIntoViewIfNeeded();
}

const info = (page: Page) => page.locator('#app [data-module-info]');
const card = (page: Page, key: string) => page.locator('#app .callout[data-key="' + key + '"]');
const focusedKey = (page: Page) => page.evaluate(() => document.querySelector('#app')!.shadowRoot!.activeElement?.getAttribute('data-key') ?? null);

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

  // After a shipped shift, a practice run is a new round: the page lands and only Comms reacts.
  await page.evaluate(() => sessionStorage.clear());
  await doneStation(page, 'clean');
  await expect(page.locator('#app [data-inspect]')).toHaveCount(8);
  await card(page, 'water').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'water');
  await page.locator('#app [data-practice]').click();
  await expect(page.locator('#app .alarm .chip-practice')).toHaveText('Practice run, not recorded');
  await expect(info(page)).toHaveCount(0);
  await expectOnlyFailingModuleReacts(page);
  // The failing module still goes in.
  await page.locator('#app button.callout.broken').click();
  await page.waitForURL('**/play/comms-uplink/');
});

test('after a shipped PR, every module’s card and hull open its info', async ({ page }) => {
  await doneStation(page, 'clean');
  await expect(page.locator('#app [data-caption-hint]')).toHaveText('Click any module to read up on it.');
  await expect(page.locator('#app button.callout[data-inspect]')).toHaveCount(8);

  // The cards. Clicking another module swaps the panel.
  for (const m of MODULES) {
    await card(page, m.key).click();
    await expect(info(page)).toHaveCount(1);
    await expect(info(page)).toHaveAttribute('data-module-info', m.key);
    await expect(info(page).locator('.mi-title')).toHaveText(m.name);
    const repaired = m.key === 'comms';
    await expect(info(page).locator('[data-mi-status]')).toHaveText(repaired ? 'Repaired today' : 'Nominal');
    await expect(info(page).locator('[data-mi-today]')).toHaveText(repaired ? 'Incident #142. You shipped the fix.' : 'No incidents. Enjoy it while it lasts.');
    await expect(info(page).locator('.mi-stat')).toHaveCount(2);
    await expect(info(page).locator('.mi-fun')).toContainText('Fun fact');
    await expect(card(page, m.key)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#app .callout[aria-expanded="true"]')).toHaveCount(1);
  }

  // The hull: each module's own faces.
  for (const m of MODULES) {
    await page.keyboard.press('Escape');
    await expect(info(page)).toHaveCount(0);
    const at = await pointOn(page, m.key);
    expect(at, m.key + ' should be visible somewhere').not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect(info(page)).toHaveAttribute('data-module-info', m.key);
    await expect(info(page).locator('.mi-title')).toHaveText(m.name);
  }
  await expect(page).toHaveURL(/#\/station$/);
});

test('a mitigated module still limps in its info; the rest are nominal', async ({ page }) => {
  await doneStation(page, 'mitigated');
  await expect(page.locator('#app [data-caption-hint]')).toBeVisible();
  // The failing module stays red, but it's no longer a way in.
  await expect(page.locator('#app .callout.broken[data-inspect]')).toHaveCount(1);
  await expect(page.locator('#app [data-enter]')).toHaveCount(0);
  await card(page, 'comms').click();
  await expect(info(page)).toHaveAttribute('data-tone', 'limping');
  await expect(info(page).locator('[data-mi-status]')).toHaveText('Still limping');
  await expect(info(page).locator('[data-mi-today]')).toHaveText('Incident #142. Mitigated, not fixed.');
  await card(page, 'crew').click();
  await expect(info(page).locator('[data-mi-status]')).toHaveText('Nominal');
  await expect(page).toHaveURL(/#\/station$/);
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

test('keyboard reaches every module; Escape and the close button close the info', async ({ page }) => {
  await doneStation(page, 'clean');
  await page.locator('#app .station-svg').focus();
  const reached: string[] = [];
  for (let i = 0; i < MODULES.length; i++) {
    await page.keyboard.press('Tab');
    reached.push((await focusedKey(page))!);
  }
  expect([...reached].sort()).toEqual(MODULES.map((m) => m.key).sort());

  // Enter opens the focused module's info and moves focus into it.
  const last = reached[reached.length - 1];
  await page.keyboard.press('Enter');
  await expect(info(page)).toHaveAttribute('data-module-info', last);
  await expect(info(page)).toHaveAttribute('role', 'dialog');
  expect(await page.evaluate(() => !!document.querySelector('#app')!.shadowRoot!.activeElement?.closest('[data-module-info]'))).toBe(true);

  // Escape closes it and hands focus back to the card.
  await page.keyboard.press('Escape');
  await expect(info(page)).toHaveCount(0);
  expect(await focusedKey(page)).toBe(last);
  await expect(card(page, last)).toHaveAttribute('aria-expanded', 'false');

  // So does the close button.
  await card(page, 'water').click();
  await expect(info(page)).toHaveAttribute('data-module-info', 'water');
  await info(page).locator('[data-mi-close]').click();
  await expect(info(page)).toHaveCount(0);
  await expect(card(page, 'water')).toHaveAttribute('aria-expanded', 'false');

  // Escape in the menu closes the menu, not the panel behind it.
  await card(page, 'nav').click();
  await page.locator('#app [data-menu-open]').click();
  await expect(page.locator('#app .drawer-layer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#app .drawer-layer')).toBeHidden();
  await page.waitForTimeout(200);
  await expect(info(page)).toHaveCount(1);
  await expect(info(page)).toHaveAttribute('data-module-info', 'nav');
  // A second Escape closes the panel.
  await page.keyboard.press('Escape');
  await expect(info(page)).toHaveCount(0);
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
  await expect(page).toHaveURL(/#\/station$/);
});
