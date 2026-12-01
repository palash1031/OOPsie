// The editor's diff against the file as it shipped, the way VS Code's source
// control shows it: a bar in the gutter for each changed run of lines (green
// added, blue modified, a red wedge where lines were deleted). Click a bar, or
// turn on "Show changes", to see the change inline: the original lines in red
// above the current ones in green, with the exact words that changed lit up,
// and a Revert that puts the original back as an ordinary (undoable) edit.
// View-only: it never touches what's saved or how the PR is graded.
import { language, type Language } from '@codemirror/language';
import { type EditorState, type Extension, type Range, RangeSet, StateEffect, StateField, type Text } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, gutter, GutterMarker, keymap, WidgetType } from '@codemirror/view';
import { highlightTree, type Highlighter } from '@lezer/highlight';
import { icon } from '../ui/icons';
import { lineChunks, spansByLine, wordDiff, type LineChunk, type Span } from './linediff';

export interface DiffSummary {
  /** Changed runs of lines. */
  changes: number;
  added: number;
  removed: number;
}

/** The original file, split up once. */
interface Base {
  lines: string[];
  /** Offset of each line in the original text. */
  starts: number[];
  text: string;
  highlighter: Highlighter;
  /** Parsed on first use, for syntax colours on the original lines. */
  tree?: ReturnType<Language['parser']['parse']> | null;
}

interface Chunk extends LineChunk {
  /** The changed lines in the document, from the first one's start to the last one's end. A deletion is the point where lines went. */
  from: number;
  to: number;
  /** Start of the first and last lines that carry the chunk's gutter marker. */
  markFrom: number;
  markTo: number;
}

interface DiffValue {
  base: Base;
  chunks: Chunk[];
  /** A position inside each chunk the player opened, mapped through edits. */
  open: number[];
  /** "Show changes": every chunk open. */
  all: boolean;
  deco: DecorationSet;
  markers: RangeSet<GutterMarker>;
}

type Kind = 'added' | 'modified' | 'deleted';

const toggleChunk = StateEffect.define<number>();
const closeChunks = StateEffect.define<null>();
const setShowAll = StateEffect.define<boolean>();

const kindOf = (c: LineChunk): Kind => (c.toA === c.fromA ? 'added' : c.toB === c.fromB ? 'deleted' : 'modified');
const inside = (c: Chunk, pos: number) => c.from <= pos && pos <= c.to;

function findChunks(base: Base, doc: Text): Chunk[] {
  const lines: string[] = [];
  for (const line of doc.iterLines()) lines.push(line);
  return lineChunks(base.lines, lines).map((c) => {
    if (c.toB > c.fromB) {
      const first = doc.line(c.fromB + 1);
      const last = doc.line(c.toB);
      return { ...c, from: first.from, to: last.to, markFrom: first.from, markTo: last.from };
    }
    // A deletion: the wedge sits on the line after it, or under the last line.
    const at = c.fromB < doc.lines ? doc.line(c.fromB + 1).from : doc.length;
    const mark = doc.lineAt(at).from;
    return { ...c, from: at, to: at, markFrom: mark, markTo: mark };
  });
}

// ---------- Gutter ----------

class ChangeMarker extends GutterMarker {
  constructor(
    readonly kind: Kind | 'deleted-end',
    readonly open: boolean,
  ) {
    super();
    this.elementClass = 'cm-diff-has' + (open ? ' cm-diff-open' : '');
  }
  eq(other: ChangeMarker) {
    return other.kind === this.kind && other.open === this.open;
  }
  toDOM() {
    const bar = document.createElement('div');
    bar.className = 'cm-diff-bar cm-diff-' + this.kind;
    const what = this.kind === 'added' ? 'Added' : this.kind === 'modified' ? 'Changed' : 'Deleted';
    bar.title = what + ' since the original. Click to ' + (this.open ? 'hide' : 'see') + ' the change.';
    return bar;
  }
}

const markerCache = new Map<string, ChangeMarker>();
const markerFor = (kind: ChangeMarker['kind'], open: boolean) => {
  const key = kind + open;
  let marker = markerCache.get(key);
  if (!marker) markerCache.set(key, (marker = new ChangeMarker(kind, open)));
  return marker;
};

// ---------- The original lines, inline ----------

type Piece = { text: string; cls: string };

/** The original lines of a chunk, cut into pieces by syntax colour and by the words that were removed. */
function originalLines(base: Base, state: EditorState, c: Chunk, removed: readonly Span[]): Piece[][] {
  if (base.tree === undefined) {
    const lang = state.facet(language);
    base.tree = lang ? lang.parser.parse(base.text) : null;
  }
  const lines = base.lines.slice(c.fromA, c.toA);
  const words = spansByLine(lines, removed);
  return lines.map((text, n) => {
    const start = base.starts[c.fromA + n];
    const styles: [number, number, string][] = [];
    if (base.tree) highlightTree(base.tree, base.highlighter, (from, to, cls) => styles.push([from - start, to - start, cls]), start, start + text.length);
    const cuts = new Set([0, text.length]);
    for (const [from, to] of [...styles, ...words[n]]) cuts.add(Math.max(0, from)).add(Math.min(text.length, to));
    const points = [...cuts].sort((x, y) => x - y);
    const pieces: Piece[] = [];
    for (let k = 0; k + 1 < points.length; k++) {
      const [from, to] = [points[k], points[k + 1]];
      if (from >= to) continue;
      const cls = styles.filter(([f, t]) => f <= from && to <= t).map(([, , s]) => s);
      if (words[n].some(([f, t]) => f <= from && to <= t)) cls.push('cm-diff-word-del');
      pieces.push({ text: text.slice(from, to), cls: cls.join(' ') });
    }
    return pieces;
  });
}

interface ChunkInfo {
  index: number;
  total: number;
  added: number;
  removed: number;
  /** A per-chunk peek can be closed; with "Show changes" on, every chunk stays open. */
  closable: boolean;
}

class ChunkWidget extends WidgetType {
  readonly key: string;
  constructor(
    readonly lines: Piece[][],
    readonly info: ChunkInfo,
  ) {
    super();
    this.key = JSON.stringify([lines, info]);
  }

  eq(other: ChunkWidget) {
    return other.key === this.key;
  }

  get estimatedHeight() {
    return 27 + this.lines.length * 21.6;
  }

  toDOM(view: EditorView) {
    const { index, total, added, removed, closable } = this.info;
    const dom = document.createElement('div');
    dom.className = 'cm-diff-chunk';
    dom.setAttribute('role', 'group');
    dom.setAttribute('aria-label', 'Change ' + (index + 1) + ' of ' + total);

    const head = document.createElement('div');
    head.className = 'cm-diff-head';
    const title = document.createElement('span');
    title.className = 'cm-diff-title';
    title.textContent = 'Change ' + (index + 1) + ' of ' + total;
    const stat = document.createElement('span');
    stat.className = 'cm-diff-stat';
    if (removed) stat.append(Object.assign(document.createElement('span'), { className: 'cm-diff-stat-del', textContent: '−' + removed }));
    if (added) stat.append(Object.assign(document.createElement('span'), { className: 'cm-diff-stat-add', textContent: '+' + added }));
    const spacer = document.createElement('span');
    spacer.className = 'cm-diff-spacer';
    head.append(title, stat, spacer, this.button('revert', icon('undo', 13, 2.4).value + '<span>Revert</span>', 'Put the original lines back (undo with ⌘Z)'));
    if (closable) head.append(this.button('close', icon('close', 13, 2.4).value, 'Hide this change (Esc)', 'Hide change'));
    dom.append(head);

    if (this.lines.length) {
      const old = document.createElement('div');
      old.className = 'cm-diff-old';
      old.setAttribute('aria-label', 'Original');
      for (const pieces of this.lines) {
        const line = document.createElement('div');
        line.className = 'cm-diff-old-line';
        for (const piece of pieces) {
          if (!piece.cls) line.append(piece.text);
          else line.append(Object.assign(document.createElement('span'), { className: piece.cls, textContent: piece.text }));
        }
        if (!pieces.length) line.append(document.createElement('br'));
        old.append(line);
      }
      dom.append(old);
    }

    // Keep the editor's focus and cursor when a button is pressed with the mouse.
    dom.addEventListener('mousedown', (event) => {
      if ((event.target as Element).closest('button')) event.preventDefault();
    });
    dom.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-diff-action]');
      if (!button) return;
      const value = view.state.field(diffField, false);
      const chunk = value?.chunks.find((c) => inside(c, view.posAtDOM(dom)));
      if (!value || !chunk) return;
      if (button.dataset.diffAction === 'revert') revert(view, value.base, chunk);
      else view.dispatch({ effects: toggleChunk.of(chunk.from) });
      view.focus();
    });
    return dom;
  }

  private button(action: string, content: string, title: string, label?: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cm-diff-btn';
    button.dataset.diffAction = action;
    button.title = title;
    if (label) button.setAttribute('aria-label', label);
    button.innerHTML = content;
    return button;
  }

  ignoreEvent() {
    return true;
  }
}

const insertedLine = Decoration.line({ class: 'cm-diff-ins' });
const insertedWord = Decoration.mark({ class: 'cm-diff-word-ins' });

function build(base: Base, state: EditorState, chunks: Chunk[], open: number[], all: boolean): DiffValue {
  const doc = state.doc;
  const deco: Range<Decoration>[] = [];
  const markers: Range<GutterMarker>[] = [];
  chunks.forEach((c, index) => {
    const kind = kindOf(c);
    const expanded = all || open.some((p) => inside(c, p));
    if (kind === 'deleted') markers.push(markerFor(c.fromB < doc.lines ? 'deleted' : 'deleted-end', expanded).range(c.markFrom));
    else for (let n = c.fromB + 1; n <= c.toB; n++) markers.push(markerFor(kind, expanded).range(doc.line(n).from));
    if (!expanded) return;

    const current = doc.sliceString(c.from, c.to);
    const words = kind === 'modified' ? wordDiff(base.lines.slice(c.fromA, c.toA).join('\n'), current) : null;
    const info = { index, total: chunks.length, added: c.toB - c.fromB, removed: c.toA - c.fromA, closable: !all };
    const widget = new ChunkWidget(originalLines(base, state, c, words?.before ?? []), info);
    deco.push(Decoration.widget({ widget, block: true, side: c.fromB < doc.lines ? -1 : 1 }).range(c.from));
    for (let n = c.fromB + 1; n <= c.toB; n++) deco.push(insertedLine.range(doc.line(n).from));
    if (words) {
      let lineStart = c.from;
      const lines = current.split('\n');
      spansByLine(lines, words.after).forEach((spans, n) => {
        for (const [from, to] of spans) deco.push(insertedWord.range(lineStart + from, lineStart + to));
        lineStart += lines[n].length + 1;
      });
    }
  });
  return { base, chunks, open, all, deco: Decoration.set(deco, true), markers: RangeSet.of(markers, true) };
}

const diffField = StateField.define<DiffValue>({
  create() {
    throw new Error('inlineDiff() sets up the diff field');
  },
  update(value, tr) {
    let { chunks, open, all } = value;
    if (tr.docChanged) {
      chunks = findChunks(value.base, tr.state.doc);
      open = open.map((p) => tr.changes.mapPos(p, -1));
    }
    for (const effect of tr.effects) {
      if (effect.is(setShowAll)) {
        all = effect.value;
        open = [];
      } else if (effect.is(closeChunks)) {
        open = [];
      } else if (effect.is(toggleChunk)) {
        const chunk = chunks.find((c) => inside(c, effect.value));
        if (chunk) open = open.some((p) => inside(chunk, p)) ? open.filter((p) => !inside(chunk, p)) : [...open, chunk.from];
      }
    }
    // A chunk that's gone (reverted, or typed back to the original) closes.
    if (chunks !== value.chunks) open = open.filter((p) => chunks.some((c) => inside(c, p)));
    if (chunks === value.chunks && open === value.open && all === value.all) return value;
    return build(value.base, tr.state, chunks, open, all);
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.deco),
});

/** Puts a chunk's original lines back, as an ordinary edit: it can be undone, and it's unsaved until you save. */
function revert(view: EditorView, base: Base, c: Chunk): void {
  const doc = view.state.doc;
  const text = base.lines.slice(c.fromA, c.toA).join('\n');
  let change: { from: number; to?: number; insert?: string };
  if (c.toB > c.fromB && c.toA > c.fromA) change = { from: c.from, to: c.to, insert: text };
  else if (c.toB > c.fromB) {
    // Added lines: remove them along with one line break.
    if (c.toB < doc.lines) change = { from: c.from, to: doc.line(c.toB + 1).from };
    else if (c.fromB > 0) change = { from: doc.line(c.fromB).to, to: c.to };
    else change = { from: 0, to: doc.length };
  } else if (c.fromB < doc.lines) change = { from: c.from, insert: text + '\n' };
  else change = { from: doc.length, insert: '\n' + text };
  view.dispatch({ changes: change, userEvent: 'revert' });
}

const diffTheme = EditorView.theme({
  '.cm-diff-gutter': { width: '9px' },
  '.cm-diff-gutter .cm-gutterElement': { position: 'relative' },
  '.cm-diff-has': { cursor: 'pointer' },
  '.cm-diff-bar': { position: 'absolute', inset: '0' },
  '.cm-diff-bar::before': { content: '""', position: 'absolute', top: '0', bottom: '0', left: '2px', width: '3px', transition: 'width 0.12s ease' },
  '.cm-diff-has:hover .cm-diff-bar::before, .cm-diff-open .cm-diff-bar::before': { width: '5px' },
  '.cm-diff-added::before': { background: '#3FD98A' },
  '.cm-diff-modified::before': { background: '#4FA8F5' },
  // A wedge pointing into the code, on the boundary where lines were deleted.
  '.cm-diff-deleted::before, .cm-diff-deleted-end::before': {
    top: '-5px',
    bottom: 'auto',
    left: '1px',
    width: '0',
    height: '0',
    borderTop: '5px solid transparent',
    borderBottom: '5px solid transparent',
    borderLeft: '6px solid #FF6B6B',
  },
  '.cm-diff-deleted-end::before': { top: 'auto', bottom: '-5px' },
  '.cm-diff-has:hover .cm-diff-deleted::before, .cm-diff-has:hover .cm-diff-deleted-end::before, .cm-diff-open .cm-diff-deleted::before, .cm-diff-open .cm-diff-deleted-end::before': {
    width: '0',
    borderLeftWidth: '8px',
  },

  // Changed lines, shown inline. Translucent, so a selection still shows through.
  '.cm-diff-ins': { backgroundImage: 'linear-gradient(rgba(63, 217, 138, 0.1), rgba(63, 217, 138, 0.1))' },
  // Plain fills (no radius or outline): a change that spans several syntax tokens is several spans, and should read as one.
  '.cm-diff-word-ins': { backgroundColor: 'rgba(63, 217, 138, 0.3)' },
  '.cm-diff-chunk': { margin: '2px 0 0', fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace' },
  // A selection running past a change is drawn by the editor's selection layer (seen through
  // the translucent fills), so the browser's own highlight would only double it up.
  '.cm-diff-chunk ::selection': { backgroundColor: 'transparent' },
  '.cm-diff-head': {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '25px',
    padding: '0 6px 0 8px',
    borderTop: '1px solid #22304A',
    background: 'rgba(16, 24, 42, 0.78)',
    color: '#8C97AD',
    font: '600 11.5px "Chakra Petch", system-ui, sans-serif',
    letterSpacing: '0.02em',
    userSelect: 'none',
  },
  '.cm-diff-stat': { display: 'inline-flex', gap: '6px', font: '600 11px "JetBrains Mono", ui-monospace, monospace' },
  '.cm-diff-stat-del': { color: '#FF9C9C' },
  '.cm-diff-stat-add': { color: '#8FF0B4' },
  '.cm-diff-spacer': { flex: '1 1 auto' },
  '.cm-diff-btn': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    height: '20px',
    padding: '0 7px',
    border: '1px solid transparent',
    borderRadius: '5px',
    background: 'none',
    color: '#C9D1E0',
    font: '600 11.5px "Chakra Petch", system-ui, sans-serif',
    cursor: 'pointer',
  },
  '.cm-diff-btn:hover': { background: '#1B2438', borderColor: '#2A3854', color: '#E8ECF4' },
  '.cm-diff-btn:focus-visible': { outline: '2px solid #6FD3FF', outlineOffset: '0' },
  '.cm-diff-old': { background: 'rgba(255, 107, 107, 0.09)', padding: '0' },
  '.cm-diff-old-line': { padding: '0 2px 0 6px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word', opacity: '0.9' },
  '.cm-diff-word-del': { backgroundColor: 'rgba(255, 107, 107, 0.32)' },
});

/** The diff against `original`, with its gutter, inline view and revert. `highlighter` colours the original lines. */
export function inlineDiff(original: string, highlighter: Highlighter): Extension {
  const text = original.replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const starts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    starts.push(offset);
    offset += line.length + 1;
  }
  const base: Base = { lines, starts, text, highlighter };
  return [
    diffField.init((state) => build(base, state, findChunks(base, state.doc), [], false)),
    gutter({
      class: 'cm-diff-gutter',
      markers: (view) => view.state.field(diffField).markers,
      domEventHandlers: {
        mousedown(view, line, event) {
          const value = view.state.field(diffField);
          const chunk = value.chunks.find((c) => c.markFrom <= line.from && line.from <= c.markTo);
          if (!chunk) return false;
          event.preventDefault();
          if (!value.all) view.dispatch({ effects: toggleChunk.of(chunk.from) });
          return true;
        },
      },
    }),
    keymap.of([
      {
        key: 'Escape',
        run: (view) => {
          const value = view.state.field(diffField);
          if (value.all || !value.open.length) return false;
          view.dispatch({ effects: closeChunks.of(null) });
          return true;
        },
      },
    ]),
    diffTheme,
  ];
}

export function diffSummary(state: EditorState): DiffSummary {
  const value = state.field(diffField, false);
  if (!value) return { changes: 0, added: 0, removed: 0 };
  let added = 0;
  let removed = 0;
  for (const c of value.chunks) {
    added += c.toB - c.fromB;
    removed += c.toA - c.fromA;
  }
  return { changes: value.chunks.length, added, removed };
}

/** Whether the chunk list changed in this update (so the summary may have). */
export const diffChanged = (before: EditorState, after: EditorState): boolean =>
  before.field(diffField, false)?.chunks !== after.field(diffField, false)?.chunks;

/** Turns "Show changes" (every change inline) on or off. */
export const showAllChanges = (on: boolean) => setShowAll.of(on);
export const showingAllChanges = (state: EditorState): boolean => state.field(diffField, false)?.all ?? false;
