// The daily rotation: the calendar built from the metas this build has (no
// shared list, so incidents merge in any order and gaps are fine), the rerun
// rule, what the play page may load, and the pinned "today" for tests.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IncidentMeta, StationModule } from '../../src/engine/types';
import { admit, airDate, CATALOGUE_START, FIRST_NUMBER, LAUNCH, METAS, pageFor, plannedDate, today, TODAY_KEY } from '../../src/puzzles/rotation';
import { addDays, daysBetween } from '../../src/ui/stats';

const meta = (number: number, stationModule: StationModule = 'nav', date?: string): IncidentMeta => ({
  id: 'incident-' + number,
  number,
  ...(date ? { date } : {}),
  sev: 'SEV-3',
  module: 'Module',
  stationModule,
  title: 'Title',
  failure: 'Broken',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:00', crewAffected: 'All six' },
  captions: { repaired: 'Fixed.', mitigated: 'Mostly.' },
});
const launch = { ...meta(142, 'comms', LAUNCH), id: 'comms-uplink' };

describe('the calendar from this build’s metas', () => {
  const days = METAS.map(airDate);

  it('starts with #142 on launch day', () => {
    expect(METAS[0]).toMatchObject({ id: 'comms-uplink', number: 142 });
    expect(airDate(METAS[0])).toBe(LAUNCH);
  });

  it('gives every incident its own number, id and air date', () => {
    expect(new Set(METAS.map((m) => m.number)).size).toBe(METAS.length);
    expect(new Set(METAS.map((m) => m.id)).size).toBe(METAS.length);
    expect(new Set(days).size, 'two incidents air on the same day').toBe(METAS.length);
  });

  it('only ever re-dates an incident later than its number’s day, never earlier', () => {
    for (const m of METAS.filter((m) => m.date && m.number >= FIRST_NUMBER)) {
      expect(m.date! >= plannedDate(m.number), `#${m.number} is re-dated to ${m.date}, before its planned ${plannedDate(m.number)}`).toBe(true);
    }
    for (const m of METAS) expect(airDate(m) >= LAUNCH, `#${m.number} airs before launch`).toBe(true);
  });

  it('never airs the same module two days running', () => {
    const byDay = new Map(METAS.map((m) => [airDate(m), m]));
    for (const m of METAS) {
      const next = byDay.get(addDays(airDate(m), 1));
      if (next) expect(next.stationModule, `#${m.number} and #${next.number} are both ${m.stationModule}`).not.toBe(m.stationModule);
    }
  });

  it('pages something every day: the incident airing, or a rerun of one that already aired', () => {
    const last = days.reduce((a, b) => (a > b ? a : b));
    for (let day = LAUNCH; day <= addDays(last, 60); day = addDays(day, 1)) {
      const paged = pageFor(day, METAS);
      const pagedMeta = METAS.find((m) => m.id === paged.id)!;
      expect(pagedMeta, day).toBeDefined();
      if (paged.rerun) expect(airDate(pagedMeta) < day, day).toBe(true);
      else expect(airDate(pagedMeta), day).toBe(day);
      expect(paged.rerun, day).toBe(!METAS.some((m) => airDate(m) === day));
    }
  });
});

describe('pageFor', () => {
  it('numbers air one a day from CATALOGUE_START', () => {
    expect(airDate(meta(143))).toBe(CATALOGUE_START);
    expect(airDate(meta(144))).toBe(addDays(CATALOGUE_START, 1));
    expect(airDate(meta(192))).toBe(addDays(CATALOGUE_START, 49));
    expect(airDate(meta(151, 'nav', '2027-02-01'))).toBe('2027-02-01');
  });

  it('pages the incident airing that day, not a rerun', () => {
    const metas = [launch, meta(143), meta(144, 'water')];
    expect(pageFor(LAUNCH, metas)).toEqual({ id: 'comms-uplink', rerun: false });
    expect(pageFor(addDays(CATALOGUE_START, 1), metas)).toEqual({ id: 'incident-144', rerun: false });
  });

  it('reruns #142 the day after launch if #143 isn’t merged', () => {
    expect(pageFor(CATALOGUE_START, [launch])).toEqual({ id: 'comms-uplink', rerun: true });
  });

  it('reruns pool[daysBetween(LAUNCH, day) mod pool size] of what aired before, by number', () => {
    // #146 isn't merged: its day reruns one of #142–#145.
    const metas = [meta(145, 'comms'), launch, meta(143), meta(144, 'water'), meta(147, 'power')];
    const gap = plannedDate(146);
    const pool = ['comms-uplink', 'incident-143', 'incident-144', 'incident-145'];
    expect(pageFor(gap, metas)).toEqual({ id: pool[daysBetween(LAUNCH, gap) % 4], rerun: true });
    // After the run-out, the pool is everything, and it cycles.
    const after = addDays(plannedDate(147), 1);
    const all = [...pool, 'incident-147'];
    for (let i = 0; i < 6; i++) {
      const day = addDays(after, i);
      expect(pageFor(day, metas)).toEqual({ id: all[daysBetween(LAUNCH, day) % 5], rerun: true });
    }
  });

  it('pages the first incident before anything has aired', () => {
    expect(pageFor('2026-11-30', [meta(143), launch])).toEqual({ id: 'comms-uplink', rerun: false });
  });

  it('keeps a day’s rerun as long as nothing airing before it merges later', () => {
    const before = pageFor(plannedDate(150), [launch, meta(143), meta(144, 'water')]);
    // #151 merging (after day #150) doesn't change day #150's rerun.
    expect(pageFor(plannedDate(150), [launch, meta(143), meta(144, 'water'), meta(151)])).toEqual(before);
  });
});

describe('admit: what the play page may load', () => {
  const metas = [launch, meta(143), meta(144, 'water')];
  const day = CATALOGUE_START; // #143 airs
  const none = { hasOpenRound: () => false, anything: false };

  it('loads today’s incident, and today’s for no id or an unknown one', () => {
    expect(admit('incident-143', day, none, metas)).toEqual({ id: 'incident-143', refused: false });
    expect(admit(null, day, none, metas)).toEqual({ id: 'incident-143', refused: false });
    expect(admit('nope', day, none, metas)).toEqual({ id: 'incident-143', refused: false });
  });

  it('loads one that has aired (it plays as practice)', () => {
    expect(admit('comms-uplink', day, none, metas)).toEqual({ id: 'comms-uplink', refused: false });
  });

  it('refuses a future incident, unless it has an open round or this is a dev or e2e build', () => {
    expect(admit('incident-144', day, none, metas)).toEqual({ id: 'incident-144', refused: true });
    expect(admit('incident-144', day, { hasOpenRound: (id) => id === 'incident-144', anything: false }, metas).refused).toBe(false);
    expect(admit('incident-144', day, { hasOpenRound: () => false, anything: true }, metas).refused).toBe(false);
  });
});

describe('today', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is the local date, unless a dev or e2e build has it pinned', () => {
    const now = new Date(2026, 11, 3, 0, 5).getTime();
    expect(today(now)).toBe('2026-12-03');
    const pinned = new Map([[TODAY_KEY, '2026-12-01']]);
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => pinned.get(key) ?? null });
    expect(today(now)).toBe('2026-12-01');
    pinned.set(TODAY_KEY, 'not a date');
    expect(today(now)).toBe('2026-12-03');
  });
});
