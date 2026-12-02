// localStorage holds one station at a time, but a tab can have two rounds open
// (yesterday's and today's). claimStation puts each round's data aside while the
// other one has the station, so neither wipes the other's stored-data edits.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSession, saveSession, startSession, type Session } from '../../src/engine/session';
import { claimStation, OWNER_KEY } from '../../src/engine/station';

/** A Storage that lives in memory. */
class MemoryStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  clear() {
    this.data.clear();
  }
  dump() {
    return Object.fromEntries(this.data);
  }
}

let local: MemoryStorage;
let session: MemoryStorage;
beforeEach(() => {
  local = new MemoryStorage();
  session = new MemoryStorage();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
});

const YESTERDAY = { 'station.flags': '{"on":true}', 'crew.prefs': '{}' };
const TODAY = { 'helm.prefs': '{"units":"metric"}', 'ui.theme': 'dark' };
const round = (id: string, day: string) => startSession(id, Date.now(), { day, practice: false });
const reload = (s: Session) => loadSession(s.puzzle)!;

describe('claimStation', () => {
  it('seeds a new round once, and leaves the player’s changes alone after that', () => {
    const a = round('comms-uplink', '2026-12-01');
    claimStation(a, YESTERDAY);
    expect(local.dump()).toEqual(YESTERDAY);
    expect(session.getItem(OWNER_KEY)).toBe('comms-uplink');
    local.setItem('station.flags', '{"on":false}'); // the player's fix
    claimStation(reload(a), YESTERDAY);
    expect(local.getItem('station.flags')).toBe('{"on":false}');
  });

  it('keeps each of two open rounds’ data while the other has the station', () => {
    const a = round('comms-uplink', '2026-12-01');
    claimStation(a, YESTERDAY);
    local.setItem('station.flags', '{"on":false}');

    // Today's incident loads: yesterday's round is put aside, today's seeded.
    const b = round('nav-burn-clock', '2026-12-02');
    claimStation(b, TODAY);
    expect(local.dump()).toEqual(TODAY);
    expect(reload(a).stash).toEqual({ ...YESTERDAY, 'station.flags': '{"on":false}' });
    local.setItem('helm.prefs', '{"units":"imperial"}');

    // Back to yesterday's: its data returns, edit included, and today's waits in its stash.
    claimStation(reload(a), YESTERDAY);
    expect(local.dump()).toEqual({ ...YESTERDAY, 'station.flags': '{"on":false}' });
    expect(reload(a).stash).toBeNull();
    expect(reload(b).stash).toEqual({ ...TODAY, 'helm.prefs': '{"units":"imperial"}' });

    claimStation(reload(b), TODAY);
    expect(local.dump()).toEqual({ ...TODAY, 'helm.prefs': '{"units":"imperial"}' });
    expect(session.getItem(OWNER_KEY)).toBe('nav-burn-clock');
  });

  it('doesn’t keep the data of a round that’s over', () => {
    const a = round('comms-uplink', '2026-12-01');
    claimStation(a, YESTERDAY);
    saveSession({ ...reload(a), wontfix: { at: Date.now() } });
    claimStation(round('nav-burn-clock', '2026-12-02'), TODAY);
    expect(reload(a).stash).toBeNull();
    expect(local.dump()).toEqual(TODAY);
  });

  it('reseeds a round whose data another round overwrote, and a practice run starts fresh', () => {
    const a = round('comms-uplink', '2026-12-01');
    claimStation(a, YESTERDAY);
    session.setItem(OWNER_KEY, 'someone-else'); // its data is gone, and there's no stash to restore
    claimStation(reload(a), YESTERDAY);
    expect(local.dump()).toEqual(YESTERDAY);

    local.setItem('station.flags', '{"on":false}');
    const practice = startSession('comms-uplink', Date.now(), { day: '2026-12-01', practice: true });
    claimStation(practice, YESTERDAY);
    expect(local.dump()).toEqual(YESTERDAY);
  });

  it('adopts what’s there for a round started before the station had an owner', () => {
    const a = round('comms-uplink', '2026-12-01');
    saveSession({ ...a, seeded: true });
    local.setItem('station.flags', '{"on":false}');
    claimStation(reload(a), YESTERDAY);
    expect(local.dump()).toEqual({ 'station.flags': '{"on":false}' });
  });
});
