// The in-game code editor (CodeMirror 6), themed to match the game. Loaded on
// demand (it's the biggest dependency) and mounted inside the game's shadow root.
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorSelection, EditorState, type Extension } from '@codemirror/state';
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { diffChanged, diffSummary, inlineDiff, showAllChanges, showingAllChanges, type DiffSummary } from './inlineDiff';

export type { DiffSummary } from './inlineDiff';

export interface EditorPosition {
  anchor: number;
  scrollTop: number;
}

export interface CodeEditor {
  /**
   * Shows a file. Each file keeps its own undo history for as long as the page is open.
   * `original` is the file as it shipped: the gutter and inline diff compare against it.
   */
  open(file: string, doc: string, position?: EditorPosition | null, original?: string): void;
  /** Replaces the open file's text, as an undoable edit. */
  replace(doc: string): void;
  doc(): string;
  position(): EditorPosition;
  /** Puts the cursor at the start of a line (1-based) and scrolls it into the middle. */
  goToLine(line: number): void;
  focus(): void;
  /** Shows every change inline ("Show changes"), in this file and the ones opened after it. */
  showChanges(on: boolean): void;
}

export interface EditorOptions {
  root: ShadowRoot;
  parent: HTMLElement;
  onChange(file: string, doc: string): void;
  onSave(file: string, doc: string): void;
  /** The open file's changes against its original: on open, and whenever they change. */
  onDiff?(file: string, summary: DiffSummary): void;
}

const theme = EditorView.theme(
  {
    '&': { height: '100%', fontSize: '13.5px', color: '#D6DCE8', backgroundColor: '#0B111E' },
    // Code reads as typed: no ligature turning === into one symbol. (The game's `font`
    // shorthands reset the :host setting, so it's set again here.)
    '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace', lineHeight: '1.6', fontVariantLigatures: 'none' },
    '.cm-content': { caretColor: '#FFD23F', padding: '10px 0' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#FFD23F', borderLeftWidth: '2px' },
    // The selection layer sits under the text, so anything painted on a line (the
    // active line, inline diff lines) must stay translucent or it hides the selection.
    '.cm-selectionBackground': { backgroundColor: '#2A3650' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': { backgroundColor: '#2B4C7E' },
    '.cm-panels ::selection': { backgroundColor: '#2B4C7E' },
    '.cm-activeLine': { backgroundColor: 'rgba(120, 160, 230, 0.06)' },
    '.cm-gutters': { backgroundColor: '#0B111E', color: '#4D5870', border: 'none', borderRight: '1px solid #162034' },
    '.cm-activeLineGutter': { backgroundColor: '#111A2B', color: '#A3ADC2' },
    '.cm-foldPlaceholder': { backgroundColor: '#1B2438', border: 'none', color: '#A3ADC2' },
    '&.cm-focused .cm-matchingBracket': { backgroundColor: 'rgba(111, 180, 255, 0.16)', outline: '1px solid #4D5F85' },
    // Other occurrences of the selected text, like VS Code's selection highlight.
    '.cm-selectionMatch': { backgroundColor: 'rgba(111, 180, 255, 0.13)', borderRadius: '2px', boxShadow: '0 0 0 1px rgba(111, 180, 255, 0.22)' },
    '.cm-searchMatch': { backgroundColor: '#5C4A12', outline: '1px solid #B98B00' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#8A6400' },
    '.cm-panels': { backgroundColor: '#111827', color: '#E8ECF4', borderTop: '1px solid #1F2B44' },
    '.cm-panels input, .cm-panels button': { fontFamily: 'inherit' },
    '.cm-textfield': { backgroundColor: '#0B111E', border: '1px solid #2A3854', color: '#E8ECF4' },
    '.cm-button': { backgroundImage: 'none', backgroundColor: '#1B2438', border: '1px solid #2A3854', color: '#E8ECF4' },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword], color: '#C3B1FF' },
  { tag: [t.string, t.special(t.string), t.regexp], color: '#8FF0B4' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#FFA14A' },
  { tag: [t.propertyName], color: '#9FB3D9' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#6FD3FF' },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: '#FFE27A' },
  { tag: [t.variableName, t.self], color: '#E8ECF4' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#6B7896', fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: '#A3ADC2' },
  { tag: [t.className, t.tagName, t.typeName], color: '#FF8A8A' },
  { tag: [t.attributeName, t.unit], color: '#FFA14A' },
  { tag: t.invalid, color: '#FF6B6B' },
]);

export function createEditor(options: EditorOptions): CodeEditor {
  const states = new Map<string, EditorState>();
  let current = '';
  let showAll = false;

  const extensions = (file: string, original: string): Extension[] => [
    lineNumbers(),
    inlineDiff(original, highlight),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    foldGutter(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    file.endsWith('.css') ? css() : javascript(),
    syntaxHighlighting(highlight),
    theme,
    EditorView.lineWrapping,
    keymap.of([
      {
        key: 'Mod-s',
        preventDefault: true,
        run: (view) => {
          options.onSave(current, view.state.doc.toString());
          return true;
        },
      },
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...searchKeymap,
      ...historyKeymap,
      ...foldKeymap,
      indentWithTab,
    ]),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) options.onChange(current, update.state.doc.toString());
      if (diffChanged(update.startState, update.state)) options.onDiff?.(current, diffSummary(update.state));
    }),
    EditorView.contentAttributes.of({ 'aria-label': 'Code editor' }),
  ];

  const view = new EditorView({
    parent: options.parent,
    root: options.root,
    state: EditorState.create({ doc: '', extensions: extensions('', '') }),
  });

  return {
    open(file, doc, position, original = doc) {
      if (current) states.set(current, view.state);
      current = file;
      const saved = states.get(file);
      view.setState(saved && saved.doc.toString() === doc ? saved : EditorState.create({ doc, extensions: extensions(file, original) }));
      if (showingAllChanges(view.state) !== showAll) view.dispatch({ effects: showAllChanges(showAll) });
      options.onDiff?.(file, diffSummary(view.state));
      if (position) {
        const anchor = Math.min(position.anchor, view.state.doc.length);
        view.dispatch({ selection: EditorSelection.cursor(anchor) });
        requestAnimationFrame(() => (view.scrollDOM.scrollTop = position.scrollTop));
      }
    },
    replace(doc) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } });
    },
    doc: () => view.state.doc.toString(),
    position: () => ({ anchor: view.state.selection.main.head, scrollTop: view.scrollDOM.scrollTop }),
    goToLine(line) {
      const target = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
      view.dispatch({ selection: EditorSelection.cursor(target.from), effects: EditorView.scrollIntoView(target.from, { y: 'center' }) });
      view.focus();
    },
    focus: () => view.focus(),
    showChanges(on) {
      showAll = on;
      if (showingAllChanges(view.state) !== on) view.dispatch({ effects: showAllChanges(on) });
    },
  };
}
