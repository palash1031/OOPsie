// The in-game Console: the crew's story, the station's warnings and errors
// (with links to the line in Sources), failed requests (with links to Network),
// and a prompt that runs code on the station.
import { $, html, reducedMotion } from '../../ui/dom';
import { duckSvg } from '../../ui/duck';
import { icon, iconPath } from '../../ui/icons';
import type { ConsoleEntry, DevtoolsStore } from './capture';
import { evaluate } from './evaluate';
import { preview, renderArgs, resultNode } from './inspect';

export interface Panel {
  show(): void;
  hide(): void;
}

const HISTORY_KEY = 'oopsie:console-history';
const MAX_ROWS = 400;

export function mountConsole(
  container: HTMLElement,
  store: DevtoolsStore,
  o: { onSource(file: string, line: number): void; onRequest(id: number): void },
): Panel & { focus(): void } {
  container.innerHTML = html`
    <div class="dt-console">
      <div class="dt-toolbar">
        <button type="button" class="dt-icon-btn" data-clear title="Clear console" aria-label="Clear console">${icon('cross', 16, 2.2)}</button>
        <input type="search" class="dt-filter" placeholder="Filter" aria-label="Filter console" spellcheck="false">
        <select class="dt-select" aria-label="Log levels" data-levels>
          <option value="all">All levels</option>
          <option value="error">Errors</option>
          <option value="warn">Warnings</option>
          <option value="info">Info and logs</option>
        </select>
      </div>
      <div class="dt-log-wrap">
        <button type="button" class="dt-pill dt-jump" data-jump title="Jump to the latest message" hidden>${iconPath('M12 5v14M6 13l6 6 6-6', 14, 2.6)}<span data-jump-text></span></button>
        <div class="dt-log" data-log>
          <div class="dt-banner">
            <span class="dt-banner-duck" aria-hidden="true">${duckSvg('calm')}</span>
            <span><span class="dt-banner-title">OOPsie</span><span class="dt-banner-sub">Station Localhost on-call console. Stuck? Type duck() and explain yourself.</span></span>
          </div>
          <div data-rows></div>
        </div>
      </div>
      <form class="dt-prompt" data-prompt>
        <span class="dt-caret" aria-hidden="true">›</span>
        <textarea rows="1" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Console input: run JavaScript on the station" placeholder="station.config"></textarea>
      </form>
    </div>`.value;

  const log = $(container, '[data-log]');
  const rows = $(container, '[data-rows]');
  const filter = $<HTMLInputElement>(container, '.dt-filter');
  const levels = $<HTMLSelectElement>(container, '[data-levels]');
  const input = $<HTMLTextAreaElement>(container, 'textarea');
  let history: string[] = [];
  try {
    history = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    history = [];
  }
  let historyIndex = history.length;
  let draft = '';

  const matches = (entry: ConsoleEntry) => {
    const level = levels.value;
    if (level === 'error' && entry.level !== 'error') return false;
    if (level === 'warn' && entry.level !== 'warn') return false;
    if (level === 'info' && (entry.level === 'warn' || entry.level === 'error')) return false;
    const term = filter.value.trim().toLowerCase();
    return !term || entry.text.toLowerCase().includes(term);
  };

  const rowFor = (entry: ConsoleEntry): HTMLElement => {
    const row = document.createElement('div');
    row.className = 'dt-row kind-' + entry.kind + ' level-' + entry.level + (entry.restored ? ' restored' : '');
    row.dataset.id = String(entry.id);
    const mark = document.createElement('span');
    mark.className = 'dt-mark';
    mark.setAttribute('aria-hidden', 'true');
    if (entry.kind === 'input') mark.textContent = '›';
    else if (entry.kind === 'result') mark.textContent = '‹·';
    else if (entry.level === 'warn') mark.innerHTML = icon('alert', 14, 2.2).value;
    else if (entry.level === 'error') mark.innerHTML = icon('cross', 14, 2.6).value;
    const body = document.createElement('div');
    body.className = 'dt-row-body';
    if (entry.kind === 'input' || entry.restored || (!entry.args.length && entry.kind !== 'result')) body.textContent = entry.text;
    else if (entry.kind === 'result') body.append(resultNode(entry.args[0]));
    else if (entry.kind === 'error') {
      body.append(document.createTextNode(String(entry.args[0]) + ' '));
      const error = entry.args[1];
      const message = document.createElement('span');
      message.textContent = error instanceof Error ? error.name + ': ' + error.message : preview(error);
      body.append(message);
    } else body.append(renderArgs(entry.args));
    row.append(mark, body);
    if (entry.source) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'dt-src';
      link.dataset.file = entry.source.file;
      link.dataset.line = String(entry.source.line);
      link.textContent = entry.source.file + ':' + entry.source.line;
      link.title = 'Open in Sources';
      row.append(link);
    } else if (entry.kind === 'net' && entry.netId) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'dt-src';
      link.dataset.request = String(entry.netId);
      link.textContent = 'Network';
      link.title = 'Open in Network';
      row.append(link);
    }
    row.hidden = !matches(entry);
    return row;
  };

  let visible = false;
  const atBottom = () => log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  // Scrolled up to read, the log stops following new output (as Chrome's does). A pill
  // on its lower edge says how much has come in since, and takes you down to it.
  const jump = $<HTMLButtonElement>(container, '[data-jump]');
  const jumpText = $(container, '[data-jump-text]');
  let unseen = 0;
  const setUnseen = (n: number) => {
    unseen = n;
    jump.hidden = n === 0;
    if (!n) return;
    const label = (n > 99 ? '99+' : String(n)) + ' new message' + (n === 1 ? '' : 's');
    jumpText.textContent = label;
    jump.setAttribute('aria-label', label + ' below. Jump to the latest.');
  };
  const toLatest = () => {
    log.scrollTop = log.scrollHeight;
    setUnseen(0);
  };
  const append = (entry: ConsoleEntry) => {
    const stick = atBottom();
    const row = rowFor(entry);
    rows.append(row);
    while (rows.childElementCount > MAX_ROWS) rows.firstElementChild!.remove();
    if (stick || entry.kind === 'input' || entry.kind === 'result') toLatest();
    else if (visible && !row.hidden) setUnseen(unseen + 1);
  };
  const rebuild = () => {
    rows.replaceChildren(...store.console.slice(-MAX_ROWS).map(rowFor));
    toLatest();
  };
  log.addEventListener('scroll', () => {
    if (unseen && atBottom()) setUnseen(0);
  });
  jump.addEventListener('click', () => {
    log.scrollTo({ top: log.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' });
    setUnseen(0);
    input.focus({ preventScroll: true });
  });
  rebuild();
  store.subscribe((topic, entry) => {
    if (topic !== 'console') return;
    if (!entry) rebuild();
    else append(entry as ConsoleEntry);
  });

  const refilter = () => {
    const byId = new Map(store.console.map((e) => [String(e.id), e]));
    for (const row of rows.children as HTMLCollectionOf<HTMLElement>) {
      const entry = byId.get(row.dataset.id!);
      row.hidden = entry ? !matches(entry) : false;
    }
  };
  filter.addEventListener('input', refilter);
  levels.addEventListener('change', refilter);
  $(container, '[data-clear]').addEventListener('click', () => store.clear('console'));

  log.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLElement>('.dt-src');
    if (!link) return;
    if (link.dataset.request) o.onRequest(Number(link.dataset.request));
    else o.onSource(link.dataset.file!, Number(link.dataset.line));
  });

  const grow = () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 160) + 'px';
  };
  const run = async () => {
    const code = input.value;
    if (!code.trim()) return;
    input.value = '';
    grow();
    if (history[history.length - 1] !== code) history.push(code);
    history = history.slice(-50);
    historyIndex = history.length;
    draft = '';
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // fine
    }
    store.add({ kind: 'input', level: 'log', args: [], text: code, source: null });
    if (code.trim() === 'clear()') {
      store.clear('console');
      return;
    }
    const result = await evaluate(code);
    if (result.ok) store.add({ kind: 'result', level: 'log', args: [result.value], text: preview(result.value, 1), source: null });
    else store.add({ kind: 'error', level: 'error', args: ['Uncaught', result.error], text: 'Uncaught ' + preview(result.error), source: null });
  };
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void run();
    } else if (event.key === 'ArrowUp' && !input.value.slice(0, input.selectionStart).includes('\n')) {
      if (historyIndex === 0) return;
      if (historyIndex === history.length) draft = input.value;
      historyIndex -= 1;
      input.value = history[historyIndex];
      event.preventDefault();
      grow();
    } else if (event.key === 'ArrowDown' && !input.value.slice(input.selectionEnd).includes('\n')) {
      if (historyIndex >= history.length) return;
      historyIndex += 1;
      input.value = historyIndex === history.length ? draft : history[historyIndex];
      event.preventDefault();
      grow();
    } else if (event.key === 'l' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      store.clear('console');
    }
  });
  $(container, '[data-prompt]').addEventListener('submit', (event) => {
    event.preventDefault();
    void run();
  });

  return {
    show() {
      visible = true;
      toLatest();
    },
    hide() {
      visible = false;
    },
    focus() {
      input.focus();
    },
  };
}
