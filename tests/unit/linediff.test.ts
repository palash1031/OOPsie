import { describe, expect, it } from 'vitest';
import { lineChunks, lineDiff, rowWords, spansByLine, wordDiff } from '../../src/engine/linediff';

const render = (before: string, after: string, context?: number) =>
  lineDiff(before, after, context).map((hunk) => hunk.map((line) => line.kind + line.text));

describe('lineDiff', () => {
  it('returns no hunks for identical text', () => {
    expect(lineDiff('a\nb', 'a\nb')).toEqual([]);
  });

  it('shows a changed line as a removal then an addition, with context', () => {
    expect(render('a\nb\nc\nd\ne', 'a\nb\nX\nd\ne', 1)).toEqual([[' b', '-c', '+X', ' d']]);
  });

  it('splits distant changes into separate hunks', () => {
    const before = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].join('\n');
    const after = ['1x', '2', '3', '4', '5', '6', '7', '8', '9x'].join('\n');
    expect(render(before, after, 1)).toEqual([
      ['-1', '+1x', ' 2'],
      [' 8', '-9', '+9x'],
    ]);
  });

  it('numbers lines on both sides', () => {
    const [hunk] = lineDiff('a\nb', 'a\nnew\nb', 0);
    expect(hunk).toEqual([{ kind: '+', text: 'new', oldNo: null, newNo: 2 }]);
  });
});

describe('lineChunks', () => {
  const chunks = (before: string, after: string) => lineChunks(before.split('\n'), after.split('\n'));

  it('finds nothing in identical files', () => {
    expect(chunks('a\nb\n', 'a\nb\n')).toEqual([]);
  });

  it('reports a changed line as a modification', () => {
    expect(chunks('a\nb\nc', 'a\nX\nc')).toEqual([{ fromA: 1, toA: 2, fromB: 1, toB: 2 }]);
  });

  it('reports additions and deletions with an empty side', () => {
    expect(chunks('a\nc', 'a\nb\nc')).toEqual([{ fromA: 1, toA: 1, fromB: 1, toB: 2 }]);
    expect(chunks('a\nb\nc', 'a\nc')).toEqual([{ fromA: 1, toA: 2, fromB: 1, toB: 1 }]);
  });

  it('keeps separate runs apart', () => {
    expect(chunks('1\n2\n3\n4\n5', '1x\n2\n3\n5')).toEqual([
      { fromA: 0, toA: 1, fromB: 0, toB: 1 },
      { fromA: 3, toA: 4, fromB: 3, toB: 3 },
    ]);
  });
});

describe('wordDiff', () => {
  const changed = (before: string, after: string) => {
    const words = wordDiff(before, after)!;
    return [words.before.map(([f, t]) => before.slice(f, t)), words.after.map(([f, t]) => after.slice(f, t))];
  };

  it('pins the #142 fix down to the one token', () => {
    expect(changed("config.comms.encoding = 'text';", "config.comms.encoding = 'json';")).toEqual([['text'], ['json']]);
  });

  it('shows an insertion inside a line on one side only', () => {
    expect(changed("endpoint: '/uplink',", "endpoint: '/uplink/v2',")).toEqual([[], ['/v2']]);
  });

  it('folds a space or a symbol between two changes into one change', () => {
    expect(changed('const a = 1;', 'let b = 1;')).toEqual([['const a'], ['let b']]);
  });

  it('never folds across a line break', () => {
    expect(changed('a\nb', 'x\ny')).toEqual([['a', 'b'], ['x', 'y']]);
  });

  it('gives up on texts too big to compare word by word', () => {
    const big = (word: string) => Array.from({ length: 400 }, (_, i) => word + i).join(' ');
    expect(wordDiff(big('a'), big('b'))).toBeNull();
  });
});

describe('spansByLine and rowWords', () => {
  it('splits ranges over lines, relative to each line', () => {
    expect(spansByLine(['abc', 'de'], [[1, 5]])).toEqual([[[1, 3]], [[0, 1]]]);
  });

  it('highlights words only in runs with both removals and additions', () => {
    const rows = [
      { kind: ' ', text: 'if (x) {' },
      { kind: '-', text: "  mode = 'text';" },
      { kind: '+', text: "  mode = 'json';" },
      { kind: '+', text: '  extra();' },
      { kind: ' ', text: '}' },
      { kind: '+', text: 'tail();' },
    ];
    const words = rowWords(rows);
    expect(words[1].map(([f, t]) => rows[1].text.slice(f, t))).toEqual(['text']);
    expect(words[2].map(([f, t]) => rows[2].text.slice(f, t))).toEqual(['json']);
    expect(words[3].map(([f, t]) => rows[3].text.slice(f, t))).toEqual(['  extra();']);
    expect(words[0]).toEqual([]);
    expect(words[5]).toEqual([]);
  });
});
