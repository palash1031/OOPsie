// Diffs for the PR view and the Sources editor: a longest-common-subsequence
// line diff grouped into hunks like `git diff`, the changed runs of lines the
// editor marks in its gutter, and a word-level diff that pins down exactly what
// changed inside a run (for example 'text' → 'json').
export type DiffLine = { kind: ' ' | '-' | '+'; text: string; oldNo: number | null; newNo: number | null };
export type Hunk = DiffLine[];

type Op = ' ' | '-' | '+';

/** The edit script that turns `a` into `b`, by longest common subsequence. On ties it adds before it removes. */
function lcsOps<T>(a: readonly T[], b: readonly T[]): Op[] {
  const width = b.length + 1;
  // lcs[i * width + j] = length of the LCS of a[i..] and b[j..]
  const lcs = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i * width + j] = a[i] === b[j] ? lcs[(i + 1) * width + j + 1] + 1 : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
    }
  }
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push(' ');
      i++;
      j++;
    } else if (j < b.length && (i === a.length || lcs[i * width + j + 1] >= lcs[(i + 1) * width + j])) {
      ops.push('+');
      j++;
    } else {
      ops.push('-');
      i++;
    }
  }
  return ops;
}

export function lineDiff(before: string, after: string, context = 2): Hunk[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  for (const op of lcsOps(a, b)) {
    if (op === ' ') {
      lines.push({ kind: ' ', text: a[i], oldNo: i + 1, newNo: j + 1 });
      i++;
      j++;
    } else if (op === '+') {
      lines.push({ kind: '+', text: b[j], oldNo: null, newNo: j + 1 });
      j++;
    } else {
      lines.push({ kind: '-', text: a[i], oldNo: i + 1, newNo: null });
      i++;
    }
  }
  // Removals before additions inside each run of changes reads better.
  for (let start = 0; start < lines.length; ) {
    if (lines[start].kind === ' ') {
      start++;
      continue;
    }
    let end = start;
    while (end < lines.length && lines[end].kind !== ' ') end++;
    const run = lines.slice(start, end);
    lines.splice(start, run.length, ...run.filter((l) => l.kind === '-'), ...run.filter((l) => l.kind === '+'));
    start = end;
  }

  // Keep each changed line plus `context` lines either side; gaps split hunks.
  const keep = new Array<boolean>(lines.length).fill(false);
  lines.forEach((line, index) => {
    if (line.kind === ' ') return;
    for (let k = Math.max(0, index - context); k <= Math.min(lines.length - 1, index + context); k++) keep[k] = true;
  });
  const hunks: Hunk[] = [];
  let current: Hunk | null = null;
  lines.forEach((line, index) => {
    if (!keep[index]) {
      current = null;
      return;
    }
    if (!current) {
      current = [];
      hunks.push(current);
    }
    current.push(line);
  });
  return hunks;
}

/**
 * A run of changed lines: original lines [fromA, toA) became lines [fromB, toB)
 * (0-based, end exclusive). An empty A side is an addition, an empty B side a deletion.
 */
export interface LineChunk {
  fromA: number;
  toA: number;
  fromB: number;
  toB: number;
}

/**
 * The part of two sequences worth diffing: past their common start, and past
 * their common end too if what's left is over `limit` cells. Trimming only the
 * start gives exactly the alignment a full diff would; trimming the end can
 * shift where an ambiguous match lands, so it's kept for big inputs.
 */
function middle<T>(a: readonly T[], b: readonly T[], limit: number): { start: number; endA: number; endB: number } {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  if ((endA - start) * (endB - start) > limit) {
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
      endA--;
      endB--;
    }
  }
  return { start, endA, endB };
}

/** Past this many LCS cells a changed region is reported as one chunk rather than diffed line by line. */
const LINE_LIMIT = 4_000_000;

/** The changed runs between two files, given as lines, as `lineDiff` would find them. Unchanged lines separate the runs. */
export function lineChunks(a: readonly string[], b: readonly string[]): LineChunk[] {
  const { start, endA, endB } = middle(a, b, LINE_LIMIT);
  if (start === endA && start === endB) return [];
  if ((endA - start) * (endB - start) > LINE_LIMIT) return [{ fromA: start, toA: endA, fromB: start, toB: endB }];
  const chunks: LineChunk[] = [];
  let open: LineChunk | null = null;
  let i = start;
  let j = start;
  for (const op of lcsOps(a.slice(start, endA), b.slice(start, endB))) {
    if (op === ' ') {
      open = null;
      i++;
      j++;
      continue;
    }
    if (!open) {
      open = { fromA: i, toA: i, fromB: j, toB: j };
      chunks.push(open);
    }
    if (op === '-') open.toA = ++i;
    else open.toB = ++j;
  }
  return chunks;
}

/** A character range [from, to). */
export type Span = readonly [from: number, to: number];

// Words (identifiers and numbers), line breaks, runs of other whitespace, and single symbols.
const TOKEN = /[\p{L}\p{N}_$]+|\n|[^\S\n]+|[^]/gu;
// An unchanged stretch this small between two changes reads better folded into them.
const GLUE = /^[^\p{L}\p{N}_$\n]{1,2}$/u;
/** Past this many LCS cells (about 200 × 200 tokens) a change is too big to be worth highlighting word by word. */
const WORD_LIMIT = 40_000;

/**
 * What changed between two short texts, word by word: the ranges of `before`
 * that were removed and of `after` that were added. Null when the texts are too
 * big to compare that finely.
 */
export function wordDiff(before: string, after: string): { before: Span[]; after: Span[] } | null {
  const a = before.match(TOKEN) ?? [];
  const b = after.match(TOKEN) ?? [];
  const { start, endA, endB } = middle(a, b, WORD_LIMIT);
  if ((endA - start) * (endB - start) > WORD_LIMIT) return null;

  // Segments alternate between unchanged and changed, with their ranges on both sides.
  type Segment = { same: boolean; a: [number, number]; b: [number, number] };
  const segments: Segment[] = [];
  let posA = a.slice(0, start).join('').length;
  let posB = posA;
  const push = (same: boolean, lengthA: number, lengthB: number) => {
    const last = segments[segments.length - 1];
    if (last && last.same === same) {
      last.a[1] += lengthA;
      last.b[1] += lengthB;
    } else {
      segments.push({ same, a: [posA, posA + lengthA], b: [posB, posB + lengthB] });
    }
    posA += lengthA;
    posB += lengthB;
  };
  let i = start;
  let j = start;
  for (const op of lcsOps(a.slice(start, endA), b.slice(start, endB))) {
    if (op === ' ') push(true, a[i++].length, b[j++].length);
    else if (op === '-') push(false, a[i++].length, 0);
    else push(false, 0, b[j++].length);
  }
  // Fold a space or a stray symbol between two replacements into them: "const a" → "let b" is one change.
  const replaces = (s: Segment) => s.a[1] > s.a[0] && s.b[1] > s.b[0];
  for (let k = 1; k + 1 < segments.length; ) {
    const glue = segments[k];
    const prev = segments[k - 1];
    const next = segments[k + 1];
    if (glue.same && replaces(prev) && replaces(next) && GLUE.test(before.slice(glue.a[0], glue.a[1]))) {
      prev.a[1] = next.a[1];
      prev.b[1] = next.b[1];
      segments.splice(k, 2);
    } else {
      k++;
    }
  }
  const changed = segments.filter((s) => !s.same);
  return {
    before: changed.filter((s) => s.a[1] > s.a[0]).map((s) => s.a),
    after: changed.filter((s) => s.b[1] > s.b[0]).map((s) => s.b),
  };
}

/** Splits ranges over a text into per-line ranges, relative to each line's start. */
export function spansByLine(lines: readonly string[], spans: readonly Span[]): Span[][] {
  let lineStart = 0;
  return lines.map((line) => {
    const lineEnd = lineStart + line.length;
    const out: Span[] = [];
    for (const [from, to] of spans) {
      const f = Math.max(from, lineStart);
      const t = Math.min(to, lineEnd);
      if (f < t) out.push([f - lineStart, t - lineStart]);
    }
    lineStart = lineEnd + 1;
    return out;
  });
}

/**
 * Word-level highlights for rows of a diff (a PR hunk, or the reference fix):
 * for each row, the character ranges that changed. Only rows in a run with both
 * removals and additions get any, since a plain addition or removal is all change.
 */
export function rowWords(rows: readonly { kind: string; text: string }[]): Span[][] {
  const out: Span[][] = rows.map(() => []);
  for (let start = 0; start < rows.length; ) {
    if (rows[start].kind === ' ') {
      start++;
      continue;
    }
    let end = start;
    while (end < rows.length && rows[end].kind !== ' ') end++;
    const removed: number[] = [];
    const added: number[] = [];
    for (let k = start; k < end; k++) (rows[k].kind === '-' ? removed : added).push(k);
    if (removed.length && added.length) {
      const before = removed.map((k) => rows[k].text);
      const after = added.map((k) => rows[k].text);
      const words = wordDiff(before.join('\n'), after.join('\n'));
      if (words) {
        spansByLine(before, words.before).forEach((spans, n) => (out[removed[n]] = spans));
        spansByLine(after, words.after).forEach((spans, n) => (out[added[n]] = spans));
      }
    }
    start = end;
  }
  return out;
}
