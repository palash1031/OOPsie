import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, loadHistory, nextPageAt, recordShift, shiftDay, summarize, upgradeRecord, type ShiftRecord, type StoredShiftRecord } from '../../src/ui/stats';

// IndexedDB stand-in: the history as the game last stored it.
const stored = new Map<string, unknown>();
vi.mock('../../src/ui/store', () => ({
  kvGet: async (key: string) => stored.get(key),
  kvSet: async (key: string, value: unknown) => void stored.set(key, value),
}));

const record = (day: string, outcome: ShiftRecord['outcome'], rank: ShiftRecord['rank'], practice = false): ShiftRecord => ({
  id: day + ':comms-uplink' + (practice ? ':practice' : ''),
  day,
  incident: 'comms-uplink',
  practice,
  outcome,
  rank,
  elapsedMs: 60_000,
  hints: 0,
  report: null,
  at: Date.parse(day + 'T12:00:00'),
});

describe('shift days', () => {
  it('start at midnight: a shift day is the local date', () => {
    expect(shiftDay(new Date(2026, 10, 30, 23, 59).getTime())).toBe('2026-11-30');
    expect(shiftDay(new Date(2026, 11, 1, 0, 0).getTime())).toBe('2026-12-01');
    expect(shiftDay(new Date(2026, 11, 1, 0, 30).getTime())).toBe('2026-12-01');
    expect(shiftDay(new Date(2026, 11, 1, 9, 0).getTime())).toBe('2026-12-01');
  });

  it('page next at the coming midnight', () => {
    expect(nextPageAt(new Date(2026, 10, 30, 8, 0).getTime())).toBe(new Date(2026, 11, 1, 0, 0).getTime());
    expect(nextPageAt(new Date(2026, 10, 30, 23, 59, 59).getTime())).toBe(new Date(2026, 11, 1, 0, 0).getTime());
    expect(nextPageAt(new Date(2026, 11, 1, 0, 0).getTime())).toBe(new Date(2026, 11, 2, 0, 0).getTime());
  });

  it('add days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('summarize', () => {
  const today = '2026-11-30';

  it('starts empty', () => {
    const s = summarize([], today);
    expect(s).toMatchObject({ streak: 0, streakUp: false, uptime: null, usualRank: null, today: null });
    expect(s.last30).toEqual(new Array(30).fill('none'));
  });

  it('counts a streak through today, and through yesterday before today is played', () => {
    const history = [record('2026-11-28', 'clean', 'Principal'), record('2026-11-29', 'mitigated', 'Junior')];
    expect(summarize(history, today)).toMatchObject({ streak: 2, streakUp: false });
    const withToday = [...history, record(today, 'fixed', 'Senior')];
    expect(summarize(withToday, today)).toMatchObject({ streak: 3, streakUp: true });
  });

  it('breaks the streak on a missed day or a won’t fix', () => {
    expect(summarize([record('2026-11-27', 'clean', 'Staff'), record('2026-11-29', 'clean', 'Staff')], today).streak).toBe(1);
    expect(summarize([record('2026-11-28', 'clean', 'Staff'), record('2026-11-29', 'wontfix', 'Fired')], today).streak).toBe(0);
  });

  it('measures uptime from your first shift, ignoring practice runs', () => {
    const history = [
      record('2026-11-27', 'clean', 'Staff'),
      record('2026-11-29', 'fixed', 'Senior'),
      record('2026-11-28', 'clean', 'Principal', true),
    ];
    // 27th up, 28th missed (practice doesn't count), 29th up; today not played yet.
    expect(summarize(history, today).uptime).toBe(67);
  });

  it('counts a won’t fix as down for uptime', () => {
    const history = [record('2026-11-28', 'clean', 'Staff'), record('2026-11-29', 'wontfix', 'Fired')];
    expect(summarize(history, today).uptime).toBe(50);
  });

  it('marks the last 30 days, with today last, and a won’t fix apart from a missed day', () => {
    const s = summarize([record('2026-11-27', 'mitigated', 'Junior'), record(today, 'wontfix', 'Fired')], today);
    expect(s.last30.slice(-4)).toEqual(['mit', 'miss', 'miss', 'fired']);
    expect(s.last30.filter((m) => m === 'none')).toHaveLength(26);
  });

  it('reports the median rank as the usual one', () => {
    const history = [
      record('2026-11-26', 'clean', 'Principal'),
      record('2026-11-27', 'fixed', 'Senior'),
      record('2026-11-28', 'fixed', 'Mid'),
    ];
    expect(summarize(history, today).usualRank).toBe('Senior');
  });

  it('counts Fired in the usual rank', () => {
    const fired = (day: string) => record(day, 'wontfix', 'Fired');
    expect(summarize([fired('2026-11-26'), fired('2026-11-27'), record('2026-11-28', 'clean', 'Principal')], today).usualRank).toBe('Fired');
    expect(summarize([fired('2026-11-26'), record('2026-11-27', 'fixed', 'Senior'), record('2026-11-28', 'clean', 'Principal')], today).usualRank).toBe(
      'Senior',
    );
  });

  it('leaves practice runs out of the usual rank', () => {
    const history = [record('2026-11-28', 'clean', 'Staff'), record('2026-11-29', 'wontfix', 'Fired', true)];
    expect(summarize(history, today).usualRank).toBe('Staff');
  });
});

describe('old records', () => {
  // How a won't fix was stored before Fired existed.
  const oldWontFix = (day: string): StoredShiftRecord => ({ ...record(day, 'wontfix', 'Fired'), rank: null });

  beforeEach(() => stored.clear());

  it('read an old won’t fix as Fired, and leave ranked records alone', () => {
    expect(upgradeRecord(oldWontFix('2026-11-29')).rank).toBe('Fired');
    const kept = record('2026-11-29', 'fixed', 'Senior');
    expect(upgradeRecord(kept)).toBe(kept);
  });

  it('come back from storage as Fired, in the usual rank and the last 30 days', async () => {
    stored.set('history', [oldWontFix('2026-11-28'), oldWontFix('2026-11-29'), record('2026-11-27', 'clean', 'Principal')]);
    const history = await loadHistory();
    expect(history.map((r) => r.rank)).toEqual(['Fired', 'Fired', 'Principal']);
    const s = summarize(history, '2026-11-30');
    expect(s.usualRank).toBe('Fired');
    expect(s.last30.slice(-4)).toEqual(['ok', 'fired', 'fired', 'none']); // today not played yet
  });

  it('are saved back with their rank the next time a shift is recorded', async () => {
    stored.set('history', [oldWontFix('2026-11-29')]);
    await recordShift(record('2026-11-30', 'clean', 'Staff'));
    expect((stored.get('history') as StoredShiftRecord[]).map((r) => r.rank)).toEqual(['Fired', 'Staff']);
  });
});

describe('recordShift', () => {
  beforeEach(() => stored.clear());

  it('doesn’t record practice runs, won’t fix or not', async () => {
    await recordShift(record('2026-11-30', 'wontfix', 'Fired', true));
    await recordShift(record('2026-11-30', 'clean', 'Principal', true));
    expect(await loadHistory()).toEqual([]);
  });

  it('keeps the first official result of the day', async () => {
    await recordShift(record('2026-11-30', 'wontfix', 'Fired'));
    await recordShift(record('2026-11-30', 'clean', 'Principal'));
    expect((await loadHistory()).map((r) => r.rank)).toEqual(['Fired']);
  });
});
