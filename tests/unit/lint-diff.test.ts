import { describe, expect, it } from 'vitest';
import { diffStorage, diffValues } from '../../src/engine/diff';
import { newMaskingFindings } from '../../src/engine/lint';

describe('newMaskingFindings', () => {
  const original = "async send(m) {\n  const r = await fetch('/x', { body: m });\n  if (!r.ok) throw new Error('bad');\n  return r.json();\n}";

  it('flags an empty catch added to hide errors', () => {
    const patched = "async send(m) {\n  try {\n    const r = await fetch('/x', { body: m });\n    return r.json();\n  } catch (e) {}\n}";
    expect(newMaskingFindings(original, patched).map((f) => f.rule)).toEqual(['empty-catch']);
  });

  it('flags a function that now always returns a constant', () => {
    expect(newMaskingFindings('ok() { return check(); }', 'ok() { return true; }').map((f) => f.rule)).toEqual(['hardcoded-return']);
  });

  it('does not blame patterns that were already in the original', () => {
    const before = "function load() { return JSON.parse(get('flags') || '{}'); }";
    const after = "function load() { return JSON.parse(get('flags') || '{}') && {}; }";
    expect(newMaskingFindings(before, after)).toEqual([]);
  });

  it('flags a new literal fallback', () => {
    expect(newMaskingFindings('f(x) { return x.ok; }', 'f(x) { return x.ok || true; }').map((f) => f.rule)).toEqual(['literal-fallback']);
  });
});

describe('diffValues', () => {
  it('finds changed leaves, including Infinity', () => {
    const before = { comms: { endpoint: '/uplink', retries: Infinity, encoding: 'text' } };
    expect(diffValues(before, { comms: { endpoint: '/uplink', retries: Infinity, encoding: 'json' } })).toEqual(['comms.encoding']);
    expect(diffValues(before, { comms: { endpoint: '/uplink', retries: 3, encoding: 'text' } })).toEqual(['comms.retries']);
    expect(diffValues(before, structuredClone(before))).toEqual([]);
  });
});

describe('diffStorage', () => {
  it('reports removed, added and changed keys with token sizes', () => {
    const seed = { flags: '{"lowBandwidthComms":true,"newDockingUI":false}', theme: 'dark' };
    const now = { flags: '{"lowBandwidthComms":false,"newDockingUI":false}', extra: '1' };
    expect(diffStorage(seed, now)).toEqual([
      { key: 'extra', change: 'added', size: 1 },
      { key: 'flags', change: 'changed', size: 1 },
      { key: 'theme', change: 'removed', size: 1 },
    ]);
  });
});
