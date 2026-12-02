// Loads the station app from its files, with the player's saved edits.
//
// Edits live in the tab's session. On every load they're copied into Cache
// Storage, where the service worker picks them up and serves them at the files'
// real URLs. So the edited config.js is what the Network panel shows, what
// Sources shows, and what stack traces point at.
import { finished, loadSession, saveSession, type Session } from './session';
import type { PuzzleManifest } from './types';

/** Cache Storage name shared with public/sw.js. */
const EDITS_CACHE = 'oopsie-edits';
/** sessionStorage: the incident whose round localStorage holds right now. */
export const OWNER_KEY = 'oopsie:station-owner';

function dumpStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key !== null) out[key] = localStorage.getItem(key) ?? '';
  }
  return out;
}

function replaceStorage(data: Record<string, string>): void {
  localStorage.clear();
  for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
}

/**
 * Makes localStorage hold this round's station data, before any station code runs.
 *
 * localStorage holds one station at a time, but a tab can have two rounds open,
 * yesterday's and today's. So when another incident's unfinished round has the
 * station, its data is put aside in that round's session first, and this round's
 * own data comes back from its stash. A round that has never had the station is
 * seeded: cleared, then given the incident's starting data, once per round.
 */
export function claimStation(round: Session, seed: Record<string, string>): void {
  const owner = sessionStorage.getItem(OWNER_KEY);
  if (owner !== round.puzzle) {
    if (owner) {
      const other = loadSession(owner);
      if (other && !finished(other)) {
        other.stash = dumpStorage();
        saveSession(other);
      }
    }
    if (round.stash) {
      replaceStorage(round.stash);
      round.seeded = true;
    } else if (owner) {
      round.seeded = false; // what's there belongs to another round
    }
  }
  round.stash = null;
  if (!round.seeded) {
    replaceStorage(seed);
    round.seeded = true;
  }
  sessionStorage.setItem(OWNER_KEY, round.puzzle);
  saveSession(round);
}

export const fileUrl = (manifest: PuzzleManifest, file: string) => '/station/' + manifest.folder + '/' + file;

const contentType = (file: string) => (file.endsWith('.css') ? 'text/css' : 'text/javascript') + '; charset=utf-8';

/** Makes the service worker serve exactly this session's edits, and nothing from another session. */
export async function publishEdits(manifest: PuzzleManifest, edits: Record<string, string>): Promise<void> {
  await caches.delete(EDITS_CACHE);
  const cache = await caches.open(EDITS_CACHE);
  for (const [file, source] of Object.entries(edits)) {
    await cache.put(
      fileUrl(manifest, file),
      new Response(source, { headers: { 'Content-Type': contentType(file), 'X-Station-Build': 'your-branch' } }),
    );
  }
}

function load(element: HTMLLinkElement | HTMLScriptElement, parent: HTMLElement): Promise<void> {
  return new Promise((resolve, reject) => {
    element.addEventListener('load', () => resolve(), { once: true });
    element.addEventListener('error', () => reject(new Error('Could not load ' + (element as HTMLScriptElement).src)), { once: true });
    parent.appendChild(element);
  });
}

/** Adds the station's stylesheets and scripts to the page, in order. A script that throws doesn't stop the rest. */
export async function loadStationFiles(manifest: PuzzleManifest): Promise<void> {
  for (const file of manifest.stylesheets) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = fileUrl(manifest, file);
    await load(link, document.head);
  }
  for (const file of manifest.scripts) {
    const script = document.createElement('script');
    script.src = fileUrl(manifest, file);
    script.async = false;
    await load(script, document.body);
  }
}
