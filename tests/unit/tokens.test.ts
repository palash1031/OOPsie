import { describe, expect, it } from 'vitest';
import { editSize, sourceChangeSize, tokenize } from '../../src/engine/tokens';

describe('tokenize', () => {
  it('ignores whitespace and comments', () => {
    expect(tokenize("a  =  'x' // note\n+ 1")).toEqual(['a', '=', "'x'", '+', '1']);
  });

  it('tokenizes method source that is not a full program', () => {
    expect(tokenize('serialize(m) { return m; }')).toEqual(['serialize', '(', 'm', ')', '{', 'return', 'm', ';', '}']);
  });
});

describe('editSize', () => {
  it('counts a one-token swap as 1', () => {
    expect(sourceChangeSize("config.comms.encoding = 'text';", "config.comms.encoding = 'json';")).toBe(1);
  });

  it('is 0 for formatting-only changes', () => {
    expect(sourceChangeSize('f(a,b)', 'f( a , b )')).toBe(0);
  });

  it('counts the larger of removals and additions', () => {
    expect(editSize(['a', 'b', 'c'], ['a'])).toBe(2);
    expect(editSize(['a'], ['a', 'x', 'y', 'z'])).toBe(3);
  });

  it('sizes a rewrite of serialize() well above a one-value fix', () => {
    const before = "serialize(message) {\n  const encoding = station.config.comms.encoding;\n  return encoding === 'json' ? JSON.stringify(message) : String(message);\n}";
    const after = 'serialize(message) {\n  return JSON.stringify(message);\n}';
    expect(sourceChangeSize(before, after)).toBeGreaterThan(10);
  });
});
