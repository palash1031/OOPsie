import { describe, expect, it } from 'vitest';
import { classify, OUTCOMES, RANK_MATRIX, RANKS, rankFor, sizeLimit, TIME_BANDS, timeBand } from '../../src/engine/grade';

const MIN = 60_000;

describe('rankFor', () => {
  const times = [1 * MIN, 3 * MIN, 7 * MIN, 12 * MIN];

  it('matches the design matrix', () => {
    expect(times.map((t) => rankFor('clean', t))).toEqual(['Principal', 'Staff', 'Senior', 'Mid']);
    expect(times.map((t) => rankFor('fixed', t))).toEqual(['Staff', 'Senior', 'Mid', 'Junior']);
    expect(times.map((t) => rankFor('mitigated', t))).toEqual(['Junior', 'Junior', 'Junior', 'Intern']);
  });

  it('ranks a won’t fix Fired, however fast', () => {
    expect([0, ...times, 3 * 60 * MIN].map((t) => rankFor('wontfix', t))).toEqual(new Array(6).fill('Fired'));
  });

  it('reads the same table the debrief draws', () => {
    for (const outcome of OUTCOMES) {
      expect(times.map((t) => rankFor(outcome, t))).toEqual(RANK_MATRIX[outcome]);
      expect(RANK_MATRIX[outcome]).toHaveLength(TIME_BANDS.length);
    }
  });

  it('puts Fired at the bottom of the ladder, and only won’t fix gets there', () => {
    expect(RANKS[0]).toBe('Fired');
    expect(RANKS[1]).toBe('Intern');
    const shipped = OUTCOMES.filter((o) => o !== 'wontfix').flatMap((o) => RANK_MATRIX[o]);
    expect(shipped).not.toContain('Fired');
    // Every other rank is reachable with a shipped PR.
    expect(new Set(shipped)).toEqual(new Set(RANKS.slice(1)));
  });

  it('never ranks a worse outcome or a slower time higher', () => {
    const level = (outcome: (typeof OUTCOMES)[number], band: number) => RANKS.indexOf(RANK_MATRIX[outcome][band]);
    OUTCOMES.forEach((outcome, q) => {
      for (let t = 0; t < TIME_BANDS.length; t++) {
        if (t > 0) expect(level(outcome, t)).toBeLessThanOrEqual(level(outcome, t - 1));
        if (q > 0) expect(level(outcome, t)).toBeLessThanOrEqual(level(OUTCOMES[q - 1], t));
      }
    });
  });

  it('puts band edges in the faster band', () => {
    expect(timeBand(2 * MIN)).toBe(0);
    expect(timeBand(2 * MIN + 1)).toBe(1);
    expect(timeBand(10 * MIN)).toBe(2);
  });
});

describe('classify', () => {
  const base = { testsPassed: true, sideEffects: 0, downstream: 0, masking: 0, fixSize: 1, referenceFixSize: 1 };

  it('is clean for a small fix in the right place', () => {
    expect(classify(base)).toEqual({ quality: 'clean', reasons: [] });
  });

  it('is mitigated whenever hidden checks fail, whatever else is true', () => {
    expect(classify({ ...base, testsPassed: false }).quality).toBe('mitigated');
  });

  it('drops to fixed for side effects, downstream patches, masking or an oversized fix', () => {
    expect(classify({ ...base, sideEffects: 1 }).quality).toBe('fixed');
    expect(classify({ ...base, downstream: 1 }).quality).toBe('fixed');
    expect(classify({ ...base, masking: 1 }).quality).toBe('fixed');
    expect(classify({ ...base, fixSize: sizeLimit(1) + 1 }).quality).toBe('fixed');
    expect(classify({ ...base, fixSize: sizeLimit(1) }).quality).toBe('clean');
  });

  it('lets a correct fix written another clean way stay Clean: twice the reference, or 6 tokens over it', () => {
    // A 1-token reference (`>` to `>=`) still leaves room for `!== -1`, `Number(x)` or `JSON.parse(x)`.
    expect(sizeLimit(1)).toBe(7);
    expect(sizeLimit(3)).toBe(9);
    // From 6 tokens up, twice the reference is the bigger allowance.
    expect(sizeLimit(6)).toBe(12);
    expect(sizeLimit(10)).toBe(20);
    const ref1 = { ...base, referenceFixSize: 1 };
    expect(classify({ ...ref1, fixSize: 5 }).quality).toBe('clean');
    expect(classify({ ...ref1, fixSize: 8 })).toEqual({
      quality: 'fixed',
      reasons: ['Fix is 8 tokens; a Clean fix here is at most 7 (the reference fix is 1)'],
    });
  });
});
