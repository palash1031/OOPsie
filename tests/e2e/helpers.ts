// Shared by the browser tests: incident URLs, and pinning "today".
import type { BrowserContext, Page } from '@playwright/test';

/** The incident page for an incident. */
export const playUrl = (id: string) => '/play/?incident=' + id;

/** Matches the incident page's URL for an incident, for waitForURL. */
export const playUrlPattern = (id: string) => new RegExp('/play/\\?incident=' + id + '$');

/** #142's air date. The #142 specs play it as today's incident. */
export const LAUNCH_DAY = '2026-12-01';

/** sessionStorage key that pins "today" in dev and e2e builds (TODAY_KEY in src/puzzles/rotation.ts). */
export const TODAY_KEY = 'oopsie:today';

/**
 * Pins "today" to `day` for every page in `target`, unless the tab already has a
 * pinned day (so a test can move it mid-way). Only the date moves; the clock, and
 * the service worker's, stay real.
 */
export async function pinToday(target: Page | BrowserContext, day = LAUNCH_DAY): Promise<void> {
  await target.addInitScript(
    ([key, value]) => {
      try {
        if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, value);
      } catch {
        // about:blank has no sessionStorage.
      }
    },
    [TODAY_KEY, day],
  );
}

/** Moves "today" in this tab (takes effect on the next load). */
export const setToday = (page: Page, day: string) => page.evaluate(([key, value]) => sessionStorage.setItem(key, value), [TODAY_KEY, day]);
