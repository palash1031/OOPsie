// The incident screen: navbar and clock, the broken module (the station's own
// app, slotted in from the page), the duck, the in-game DevTools (Elements,
// Console, Sources with the station's code, Network, Application), the bottom
// bar with Open PR, the deploy, and the review and debrief after it.
// All of it lives in a shadow root, so the station app's DOM stays the only
// thing in the page's light DOM and the game's CSS never touches it.
import themeCss from '../ui/theme.css?inline';
import { $, html, shadow, type Raw } from '../ui/dom';
import { duckSvg, speak, type DuckMood } from '../ui/duck';
import { icon, iconPath } from '../ui/icons';
import { bindMenu, navHtml, openModal } from '../ui/nav';
import { announceRank, debriefHtml, reviewHtml, wireOutcome, type OutcomeContext, type OutcomeHandlers } from '../ui/outcome';
import { play } from '../ui/sound';
import { spaceHtml } from '../ui/space';
import { formatClock } from '../ui/stats';
import { mountApplication } from './devtools/applicationPanel';
import { isFailed, type DevtoolsStore } from './devtools/capture';
import { mountConsole, type Panel } from './devtools/consolePanel';
import { mountElements } from './devtools/elementsPanel';
import { mountNetwork } from './devtools/networkPanel';
import type { CodeEditor, DiffSummary } from './editor';
import { functionSpans } from './extract';
import type { CheckResult, HintTarget, PuzzleManifest } from './types';

export type DevtoolsTab = 'elements' | 'console' | 'sources' | 'network' | 'application';
const TABS: { id: DevtoolsTab; label: string }[] = [
  { id: 'elements', label: 'Elements' },
  { id: 'console', label: 'Console' },
  { id: 'sources', label: 'Sources' },
  { id: 'network', label: 'Network' },
  { id: 'application', label: 'Application' },
];

export interface ModuleActions {
  onAskDuck(): void;
  onOpenPR(): void;
  onWontFix(): void;
  onLeave(): void;
  onRestart(): void;
  onTab(tab: DevtoolsTab): void;
  onOpenFile(file: string, line?: number): void;
  onReset(file: string): void;
  onSave(file: string, doc: string): void;
  onChange(file: string, doc: string): void;
}

export interface FileMarks {
  edited: string[];
  drafts: string[];
  /** Files whose current text (saved or not) differs from the original. */
  changed: string[];
  open: string | null;
}

export interface Deploy {
  step(index: number, state: 'run' | 'done' | 'fail'): void;
  check(index: number, result: CheckResult): void;
  finish(passed: number, total: number): void;
}

export interface ModuleScreen {
  setClock(ms: number): void;
  setHealed(healed: boolean): void;
  /** The duck says a line. With `show` (a hint's target), the bubble gets a "Show me" button that goes there. */
  duckSay(text: string, meta?: string, mood?: DuckMood, show?: HintTarget): void;
  setHints(used: number, total: number): void;
  notify(text: string): void;
  setFiles(marks: FileMarks): void;
  editor(): Promise<CodeEditor>;
  showTab(tab: DevtoolsTab): void;
  startDeploy(checks: string[]): Deploy;
  showOutcome(ctx: OutcomeContext, view: 'review' | 'debrief', handlers: OutcomeHandlers, reveal?: boolean): void;
  confirmWontFix(): Promise<boolean>;
}

export interface ModuleOptions {
  practice: boolean;
  /** Mission Control reran an older incident today. */
  rerun?: boolean;
  store: DevtoolsStore;
  /** The station app's root element, for the Elements panel. */
  stationRoot: HTMLElement;
  tab: DevtoolsTab;
  /** A station file's current text (unsaved edits included), so a hint can find a function in it. */
  fileText(file: string): string;
}

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const extOf = (file: string) => file.split('.').pop() ?? '';

/** The line station function `fn` starts on in `source`, or null. Falls back to a text search if the file doesn't parse. */
function functionLine(source: string, fn: string): number | null {
  try {
    const span = functionSpans(source).find((s) => s.path === fn);
    if (span) return source.slice(0, span.start).split('\n').length;
  } catch {
    // The player's edit doesn't parse (yet).
  }
  const name = fn.split('.').pop()!;
  const index = source.split('\n').findIndex((line) => line.includes(name));
  return index < 0 ? null : index + 1;
}

/** What a hint's "Show me" button says it opens: "Network › uplink", "Sources › config.js › loadConfig()". */
function showMeLabel(target: HintTarget): string {
  switch (target.panel) {
    case 'network':
      return 'Network › ' + (target.request.split('/').pop() || target.request);
    case 'sources':
      return 'Sources › ' + target.file + (target.fn ? ' › ' + target.fn.split('.').pop() + '()' : '');
    case 'application':
      return 'Application' + (target.key ? ' › ' + target.key : '');
    default:
      return target.panel[0].toUpperCase() + target.panel.slice(1);
  }
}

function sourcesHtml(manifest: PuzzleManifest, files: string[]): Raw {
  return html`
    <div class="code-body">
      <nav class="tree" aria-label="Station files">
        <div class="tree-folder">${icon('folder', 16)}<span>${manifest.folder}</span></div>
        ${files.map(
          (file) => html`
            <button type="button" class="file" data-file="${file}" aria-current="false">
              <span class="file-badge ${extOf(file)}">${extOf(file)}</span>
              <span class="file-name">${file}</span>
              <span class="mark"></span>
            </button>`,
        )}
      </nav>
      <div class="pane">
        <div class="toolbar">
          <span class="path mono" data-path>No file open</span>
          <button type="button" class="tool-btn diff-toggle" data-diff aria-pressed="false" aria-label="Show changes" disabled title="Show every change inline, against the file as it shipped">${iconPath('M12 4.5v8M8 8.5h8M8 18.5h8', 16, 2.2)}<span class="diff-label">Changes</span><span class="diff-count" data-diff-stat></span></button>
          <button type="button" class="tool-btn" data-reset disabled>${icon('undo', 16)}<span>Reset file</span></button>
          <button type="button" class="tool-btn save" data-save disabled>${icon('restart', 16)}<span>Save &amp; Retest</span><kbd>${isMac ? '⌘S' : 'Ctrl S'}</kbd></button>
        </div>
        <div class="editor-host" data-editor>
          <div class="editor-empty">
            <p class="pixel">Open a file to read or edit it.</p>
            <p class="muted">Saving restarts the station with your change. Reset puts a file back the way it shipped.</p>
          </div>
        </div>
      </div>
    </div>`;
}

export function mountModuleScreen(host: HTMLElement, manifest: PuzzleManifest, files: string[], actions: ModuleActions, options: ModuleOptions): ModuleScreen {
  const root = shadow(host, themeCss);
  const practice: Raw | string = options.practice
    ? html`<span class="chip chip-practice">Practice</span>`
    : options.rerun
      ? html`<span class="chip chip-rerun">Rerun</span>`
      : '';
  root.innerHTML = html`
    <div class="app module-app" data-health="broken">
      ${spaceHtml()}
      <div class="tint" aria-hidden="true"></div>
      <div class="module-screen">
        ${navHtml({
          clockLabel: 'Mission elapsed',
          clock: 'T+00:00:00',
          right: html`${practice}<span class="sev-chip clip-8"><span class="sev">${manifest.sev}</span>${manifest.module}</span>`,
        })}
        <div class="heal-banner" role="status" hidden>
          ${icon('check', 20, 2.2)}
          <span><strong>Symptom cleared.</strong> ${manifest.healed} Open your PR now, or keep digging while the clock runs.</span>
        </div>
        <main class="workbench">
          <section class="station-col" aria-label="${manifest.module} module">
            <div class="app-frame"><slot></slot></div>
            <div class="duck-dock">
              <div class="duck-sprite float" data-duck>${duckSvg('calm')}</div>
              <div class="bubble" role="status">
                <p class="bubble-text" data-bubble-text>${manifest.duck.intro}</p>
                <div class="bubble-foot" data-bubble-foot>
                  <button type="button" class="bubble-show" data-bubble-show hidden><span>Show me</span><span class="bubble-show-where" data-bubble-where></span>${iconPath('M5 12h14M13 6l6 6-6 6', 16, 2.4)}</button>
                  <p class="bubble-meta" data-bubble-meta>Saving a file restarts the station. Console changes don’t survive a restart.</p>
                </div>
              </div>
            </div>
          </section>
          <section class="devtools" aria-label="DevTools">
            <div class="dt-tabs" role="tablist" aria-label="DevTools panels">
              ${TABS.map(
                (t) => html`<button type="button" role="tab" class="dt-tab" id="dt-tab-${t.id}" data-tab="${t.id}" aria-controls="dt-panel-${t.id}" aria-selected="false" tabindex="-1">${t.label}${t.id === 'console' || t.id === 'network' ? html`<span class="dt-badge" data-${t.id}-badge aria-hidden="true" hidden></span>` : ''}</button>`,
              )}
            </div>
            <div class="dt-panels">
              ${TABS.map(
                (t) => html`<div class="dt-panel" id="dt-panel-${t.id}" role="tabpanel" aria-labelledby="dt-tab-${t.id}" data-panel="${t.id}" hidden>${t.id === 'sources' ? sourcesHtml(manifest, files) : ''}</div>`,
              )}
            </div>
            <footer class="ship-note">${icon('pr', 16)}<span>Saved files and stored data ship with your PR. Console changes don’t.</span></footer>
          </section>
        </main>
        <footer class="bottombar">
          <div class="bb-group">
            <button type="button" class="btn btn-duck clip-8" data-duck-ask>Ask the duck <span class="pixel gold" data-hint-count>×0</span></button>
            <button type="button" class="btn btn-quiet clip-8" data-wontfix>Close as won’t fix</button>
          </div>
          <div class="bb-group">
            <span class="pr-note" data-pr-note>Fix the symptom to unlock your PR</span>
            <button type="button" class="btn btn-primary btn-md" data-pr disabled>${icon('pr', 20, 2.2)}<span>Open PR</span></button>
          </div>
        </footer>
      </div>
      <div class="dt-highlight" aria-hidden="true" hidden></div>
      <div class="deploy-layer" hidden></div>
      <div class="outcome-layer" hidden></div>
    </div>`.value;

  const app = $(root, '.app');
  const screen = $(root, '.module-screen');
  const clock = $(screen, '[data-clock]');
  const banner = $(root, '.heal-banner');
  const prButton = $<HTMLButtonElement>(root, '[data-pr]');
  const prNote = $(root, '[data-pr-note]');
  const duckButton = $<HTMLButtonElement>(root, '[data-duck-ask]');
  const hintCount = $(root, '[data-hint-count]');
  const bubble = $(root, '.bubble');
  const bubbleText = $(root, '[data-bubble-text]');
  const bubbleMeta = $(root, '[data-bubble-meta]');
  const bubbleFoot = $(root, '[data-bubble-foot]');
  const showButton = $<HTMLButtonElement>(root, '[data-bubble-show]');
  const showWhere = $(root, '[data-bubble-where]');
  const duck = $(root, '[data-duck]');
  const path = $(root, '[data-path]');
  const resetButton = $<HTMLButtonElement>(root, '[data-reset]');
  const saveButton = $<HTMLButtonElement>(root, '[data-save]');
  const diffButton = $<HTMLButtonElement>(root, '[data-diff]');
  const diffStat = $(root, '[data-diff-stat]');
  const editorHost = $(root, '[data-editor]');
  const deployLayer = $(root, '.deploy-layer');
  const outcomeLayer = $(root, '.outcome-layer');
  const consoleBadge = $(root, '[data-console-badge]');
  const networkBadge = $(root, '[data-network-badge]');

  let healed = false;
  let mounting = true; // until the code that mounted this screen has finished its synchronous setup (see duckSay)
  queueMicrotask(() => (mounting = false));
  let openFile: string | null = null;
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  const prNoteText = () => (healed ? 'One PR per incident, and it’s final' : 'Fix the symptom to unlock your PR');

  // Sources' "Changes" toggle: every change inline. Kept for the tab's life, so a save (a restart) doesn't turn it off.
  const SHOW_CHANGES_KEY = 'oopsie:sources:showChanges';
  let showChanges = false;
  try {
    showChanges = sessionStorage.getItem(SHOW_CHANGES_KEY) === '1';
  } catch {
    // Storage blocked: the toggle just starts off.
  }
  diffButton.setAttribute('aria-pressed', String(showChanges));
  const setDiffStat = (summary: DiffSummary) => {
    diffStat.innerHTML = summary.changes ? html`<span class="add">+${summary.added}</span><span class="del">−${summary.removed}</span>`.value : '';
  };

  let editorPromise: Promise<CodeEditor> | null = null;
  const editor = () => {
    editorPromise ??= import('./editor').then(
      ({ createEditor }) => {
        editorHost.replaceChildren();
        const created = createEditor({
          root,
          parent: editorHost,
          onChange: (file, doc) => actions.onChange(file, doc),
          onSave: (file, doc) => actions.onSave(file, doc),
          onDiff: (_file, summary) => setDiffStat(summary),
        });
        created.showChanges(showChanges);
        return created;
      },
      (error) => {
        editorPromise = null; // let the next click try again
        editorHost.innerHTML = html`<div class="editor-empty"><p class="pixel">The editor didn’t load.</p><p class="muted">Check your connection and click the file again.</p></div>`.value;
        throw error;
      },
    );
    return editorPromise;
  };

  // ---------- DevTools tabs ----------
  const panels = new Map<DevtoolsTab, Panel>();
  let network: ReturnType<typeof mountNetwork> | null = null;
  let activeTab: DevtoolsTab | null = null;
  const panelFor = (tab: DevtoolsTab): Panel | null => {
    if (tab === 'sources') return null;
    let panel = panels.get(tab);
    if (!panel) {
      const container = $(root, '[data-panel="' + tab + '"]');
      if (tab === 'console') {
        panel = mountConsole(container, options.store, {
          onSource: (file, line) => {
            showTab('sources');
            actions.onOpenFile(file, line);
          },
          onRequest: (id) => {
            showTab('network');
            network?.select(id);
          },
        });
      } else if (tab === 'network') {
        panel = network = mountNetwork(container, options.store);
      } else if (tab === 'application') {
        panel = mountApplication(container, { onRestart: () => actions.onRestart() });
      } else {
        panel = mountElements(container, options.stationRoot, $(root, '.dt-highlight'));
      }
      panels.set(tab, panel);
    }
    return panel;
  };
  const showTab = (tab: DevtoolsTab) => {
    if (tab === activeTab) return;
    if (activeTab) panelFor(activeTab)?.hide();
    activeTab = tab;
    for (const button of root.querySelectorAll<HTMLElement>('[data-tab]')) {
      const on = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
    }
    for (const panel of root.querySelectorAll<HTMLElement>('[data-panel]')) panel.hidden = panel.dataset.panel !== tab;
    panelFor(tab)?.show();
    actions.onTab(tab);
  };
  // Tab badges for what's broken since the last restart (restored entries are older):
  // the Console's errors and warnings, and Network's failed requests. Screen readers
  // hear the count in words, in the tab's name ("Network, 12 failed requests").
  const countOf = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');
  const setBadge = (badge: HTMLElement, count: number, error: boolean, words: string) => {
    badge.hidden = count === 0;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.className = 'dt-badge' + (error ? ' error' : '');
    const tab = badge.closest<HTMLElement>('[data-tab]')!;
    const label = TABS.find((t) => t.id === tab.dataset.tab)!.label;
    if (count) tab.setAttribute('aria-label', label + ', ' + words);
    else tab.removeAttribute('aria-label');
  };
  const updateBadges = () => {
    const live = options.store.console.filter((e) => !e.restored);
    const errors = live.filter((e) => e.level === 'error').length;
    const warnings = live.filter((e) => e.level === 'warn').length;
    const words = [errors ? countOf(errors, 'error') : '', warnings ? countOf(warnings, 'warning') : ''].filter(Boolean).join(', ');
    setBadge(consoleBadge, errors + warnings, errors > 0, words);
    const failed = options.store.network.filter((e) => !e.restored && isFailed(e)).length;
    setBadge(networkBadge, failed, true, countOf(failed, 'failed request'));
  };
  let badgeTimer: ReturnType<typeof setTimeout> | undefined;
  options.store.subscribe(() => {
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(updateBadges, 150);
  });
  updateBadges();
  // Network keeps its own state while hidden, so it can be linked to from the Console.
  panelFor('network');
  showTab(options.tab);

  $(root, '.dt-tabs').addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const index = TABS.findIndex((t) => t.id === activeTab);
    const next = TABS[(index + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
    showTab(next);
    root.querySelector<HTMLElement>('[data-tab="' + next + '"]')?.focus();
  });

  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const tab = target.closest<HTMLElement>('[data-tab]')?.dataset.tab as DevtoolsTab | undefined;
    const file = target.closest<HTMLElement>('.tree [data-file]')?.dataset.file;
    if (tab) {
      play('tap');
      showTab(tab);
    } else if (file) {
      play('tap');
      actions.onOpenFile(file);
    } else if (target.closest('[data-diff]') && openFile) {
      play('tap');
      showChanges = !showChanges;
      diffButton.setAttribute('aria-pressed', String(showChanges));
      try {
        sessionStorage.setItem(SHOW_CHANGES_KEY, showChanges ? '1' : '0');
      } catch {
        // Not remembered across restarts, that's all.
      }
      void editor().then((e) => e.showChanges(showChanges));
    } else if (target.closest('[data-reset]') && openFile) {
      actions.onReset(openFile);
    } else if (target.closest('[data-save]') && openFile) {
      const name = openFile;
      void editor().then((e) => actions.onSave(name, e.doc()));
    } else if (target.closest('[data-duck-ask]')) {
      actions.onAskDuck();
    } else if (target.closest('[data-wontfix]')) {
      play('tap');
      actions.onWontFix();
    } else if (target.closest('[data-pr]')) {
      actions.onOpenPR();
    }
  });

  // ---------- The duck's "Show me" (a hint's jump into DevTools) ----------
  // Resolved on click, through the same entry points as the Console's links.
  let showTarget: HintTarget | undefined;
  const showMe = (target: HintTarget) => {
    switch (target.panel) {
      case 'network': {
        showTab('network');
        const newest = options.store.network.findLast((entry) => entry.path === target.request);
        if (newest) network?.select(newest.id);
        break;
      }
      case 'sources': {
        showTab('sources');
        const line = target.fn ? functionLine(options.fileText(target.file), target.fn) : null;
        actions.onOpenFile(target.file, line ?? undefined);
        break;
      }
      case 'application': {
        showTab('application');
        const storage = panelFor('application') as (Panel & { select?(key: string): void }) | null;
        if (target.key) storage?.select?.(target.key);
        break;
      }
      default:
        showTab(target.panel);
    }
  };
  showButton.addEventListener('click', () => {
    if (!showTarget) return;
    play('tap');
    showMe(showTarget);
  });

  bindMenu(screen, [
    { id: 'leave', label: 'Back to the station', icon: 'back' },
    { id: 'wontfix', label: 'Close as won’t fix', icon: 'flag', danger: true },
  ], (id) => (id === 'leave' ? actions.onLeave() : actions.onWontFix()));

  return {
    setClock(ms) {
      clock.textContent = 'T+' + formatClock(ms);
    },
    setHealed(value) {
      healed = value;
      app.dataset.health = value ? 'healed' : 'broken';
      banner.hidden = !value;
      prButton.disabled = !value;
      clearTimeout(noteTimer);
      prNote.className = 'pr-note' + (value ? ' ok' : '');
      prNote.textContent = prNoteText();
    },
    duckSay(text, meta = '', mood = 'calm', show) {
      bubbleMeta.textContent = meta;
      bubbleMeta.hidden = !meta;
      showTarget = show;
      showButton.hidden = !show;
      showWhere.textContent = show ? showMeLabel(show) : '';
      bubbleFoot.hidden = !meta && !show;
      duck.innerHTML = duckSvg(mood).value;
      // A line said while the screen mounts is run.ts restoring the last one after a restart: show it, don't say it again.
      speak(duck, bubbleText, text, mood, mounting);
      bubble.classList.remove('pop');
      void bubble.offsetWidth; // restart the pop animation
      bubble.classList.add('pop');
    },
    setHints(used, total) {
      hintCount.textContent = '×' + used;
      if (used >= total) {
        duckButton.disabled = true;
        duckButton.firstChild!.textContent = 'Duck’s out of hints ';
      }
    },
    notify(text) {
      prNote.className = 'pr-note error';
      prNote.textContent = text;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        prNote.className = 'pr-note' + (healed ? ' ok' : '');
        prNote.textContent = prNoteText();
      }, 5000);
    },
    setFiles(marks) {
      openFile = marks.open;
      path.textContent = marks.open ?? 'No file open';
      resetButton.disabled = saveButton.disabled = diffButton.disabled = !marks.open;
      if (!marks.open) diffStat.textContent = '';
      for (const button of root.querySelectorAll<HTMLElement>('.tree [data-file]')) {
        const file = button.dataset.file!;
        button.setAttribute('aria-current', String(file === marks.open));
        const mark = button.querySelector('.mark')!;
        const unsaved = marks.drafts.includes(file);
        const saved = marks.edited.includes(file);
        // A tinted name means the file differs from the original, saved or not.
        const changed = marks.changed.includes(file);
        button.classList.toggle('changed', changed);
        button.title = changed ? 'Changed from the original' : '';
        mark.textContent = unsaved ? '●' : saved ? 'M' : '';
        mark.className = 'mark' + (unsaved ? ' unsaved' : saved ? ' saved' : '');
        mark.setAttribute('title', unsaved ? (changed ? 'Unsaved changes' : 'Unsaved changes, back to the original') : saved ? 'Saved edit, ships with your PR' : '');
      }
    },
    editor,
    showTab,
    startDeploy(checks) {
      deployLayer.hidden = false;
      deployLayer.innerHTML = html`
        <div class="deploy" role="dialog" aria-modal="true" aria-labelledby="deploy-title">
          <div class="deploy-card">
            <span class="mono muted small">PR #${manifest.number} · ${manifest.prTitle}</span>
            <h2 id="deploy-title" class="deploy-title">Deploying to Station Localhost</h2>
            <ol class="deploy-steps">
              <li data-step="0"><span class="step-icon"></span><span>Restarting the station from your files and stored data</span></li>
              <li data-step="1"><span class="step-icon"></span><span>Waiting for the symptom to clear</span></li>
              <li data-step="2"><span class="step-icon"></span><span>Running hidden checks</span></li>
            </ol>
            <ul class="deploy-checks">
              ${checks.map((name, i) => html`<li data-check="${i}"><span class="step-icon"></span><span>${name}</span></li>`)}
            </ul>
            <p class="deploy-result pixel" data-result hidden></p>
          </div>
        </div>`.value;
      const setIcon = (item: Element, state: 'run' | 'done' | 'fail') => {
        item.className = state;
        item.querySelector('.step-icon')!.innerHTML = (state === 'run' ? icon('spinner', 18, 2.4, 'spin') : icon(state === 'done' ? 'check' : 'cross', 18, 2.4)).value;
      };
      return {
        step(index, state) {
          setIcon($(deployLayer, '[data-step="' + index + '"]'), state);
        },
        check(index, result) {
          setIcon($(deployLayer, '[data-check="' + index + '"]'), result.pass ? 'done' : 'fail');
          play(result.pass ? 'pass' : 'fail');
        },
        finish(passed, total) {
          const result = $(deployLayer, '[data-result]');
          result.hidden = false;
          result.className = 'deploy-result pixel ' + (passed === total ? 'ok' : 'bad');
          result.textContent = passed + ' of ' + total + ' checks passed';
        },
      };
    },
    showOutcome(ctx, view, handlers, reveal = false) {
      app.dataset.health = 'done';
      screen.hidden = true;
      deployLayer.hidden = true;
      outcomeLayer.hidden = false;
      outcomeLayer.innerHTML = (view === 'review' ? reviewHtml(ctx) : debriefHtml(ctx, Date.now())).value;
      const cleanup = wireOutcome(outcomeLayer, ctx, {
        onDebrief: () => {
          cleanup();
          handlers.onDebrief();
        },
        onStation: handlers.onStation,
      });
      bindMenu(outcomeLayer.firstElementChild as HTMLElement, [{ id: 'leave', label: 'Back to the station', icon: 'back' }], () => handlers.onStation());
      window.scrollTo(0, 0);
      if (reveal) announceRank(ctx.record);
    },
    confirmWontFix() {
      return openModal(app, {
        title: 'Close as won’t fix?',
        body: html`<p>The incident ends unresolved, today’s streak resets, and you’re ranked Fired. You’ll still see what the Principal fix was.</p>`,
        actions: [
          { id: 'keep', label: 'Keep working', kind: 'ghost' },
          { id: 'close', label: 'Close it', kind: 'danger' },
        ],
      }).then((choice) => choice === 'close');
    },
  };
}
