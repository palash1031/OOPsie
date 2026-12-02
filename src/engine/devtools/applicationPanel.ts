// The in-game Application panel: the station's localStorage. Read it, edit a
// value, add or delete keys. The station reads storage when it boots, so changes
// apply after a restart. Stored data ships with your PR.
import { $, html } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { Panel } from './consolePanel';

function pretty(value: string): string {
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null ? JSON.stringify(parsed, null, 2) : value;
  } catch {
    return value;
  }
}

function compact(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value));
  } catch {
    return value;
  }
}

export function mountApplication(container: HTMLElement, o: { onRestart(): void }): Panel & { select(key: string): void } {
  container.innerHTML = html`
    <div class="dt-app">
      <div class="dt-toolbar">
        <span class="dt-app-title">Local storage <span class="mono muted">${location.origin}</span></span>
        <button type="button" class="dt-btn" data-add>${icon('cross', 14, 2.4, 'rot45')}<span>Add</span></button>
        <button type="button" class="dt-btn" data-delete disabled>Delete</button>
        <button type="button" class="dt-btn" data-clear-all>Clear all</button>
      </div>
      <div class="dt-kv-wrap">
        <table class="dt-kv">
          <thead><tr><th scope="col">Key</th><th scope="col">Value</th></tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <form class="dt-kv-editor" data-editor hidden>
        <label class="dt-field"><span>Key</span><input type="text" data-key spellcheck="false" autocomplete="off"></label>
        <label class="dt-field grow"><span>Value</span><textarea data-value spellcheck="false" rows="6"></textarea></label>
        <div class="dt-editor-actions">
          <span class="dt-hint" data-hint>Edit the value, then save.</span>
          <button type="submit" class="dt-btn primary">Save</button>
        </div>
      </form>
      <p class="dt-pane-hint" data-pick-hint>Select a key to see and edit its value.</p>
      <div class="dt-restart" data-restart-bar hidden>
        <span>The station reads storage when it boots. Restart it to use your change.</span>
        <button type="button" class="tool-btn save" data-restart>${icon('restart', 16)}<span>Restart station</span></button>
      </div>
    </div>`.value;

  const rows = $(container, '[data-rows]');
  const editor = $<HTMLFormElement>(container, '[data-editor]');
  const keyInput = $<HTMLInputElement>(container, '[data-key]');
  const valueInput = $<HTMLTextAreaElement>(container, '[data-value]');
  const hint = $(container, '[data-hint]');
  const deleteButton = $<HTMLButtonElement>(container, '[data-delete]');
  const restartBar = $(container, '[data-restart-bar]');
  let selected: string | null = null;
  let snapshot = '';
  let dirty = false;

  const entries = () => {
    const out: [string, string][] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null) out.push([key, localStorage.getItem(key) ?? '']);
    }
    return out.sort(([a], [b]) => a.localeCompare(b));
  };
  const render = () => {
    const list = entries();
    snapshot = JSON.stringify(list);
    rows.innerHTML = list.length
      ? html`${list.map(([key, value]) => html`<tr data-key="${key}" class="${key === selected ? 'selected' : ''}" tabindex="0"><td class="mono">${key}</td><td class="mono">${value}</td></tr>`)}`.value
      : html`<tr><td colspan="2" class="dt-empty">Nothing stored.</td></tr>`.value;
    deleteButton.disabled = selected === null || !list.some(([k]) => k === selected);
  };
  const open = (key: string | null) => {
    selected = key;
    editor.hidden = false;
    keyInput.value = key ?? '';
    valueInput.value = key === null ? '' : pretty(localStorage.getItem(key) ?? '');
    hint.textContent = key === null ? 'Name the key and give it a value.' : 'Edit the value, then save.';
    hint.className = 'dt-hint';
    dirty = false;
    render();
    (key === null ? keyInput : valueInput).focus();
  };
  const changed = () => {
    restartBar.hidden = false;
  };

  rows.addEventListener('click', (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('tr[data-key]');
    if (row) open(row.dataset.key!);
  });
  rows.addEventListener('keydown', (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('tr[data-key]');
    if (row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      open(row.dataset.key!);
    }
  });
  valueInput.addEventListener('input', () => (dirty = true));
  keyInput.addEventListener('input', () => (dirty = true));
  editor.addEventListener('submit', (event) => {
    event.preventDefault();
    const key = keyInput.value.trim();
    if (!key) {
      hint.textContent = 'The key needs a name.';
      hint.className = 'dt-hint error';
      return;
    }
    if (selected !== null && selected !== key) localStorage.removeItem(selected);
    localStorage.setItem(key, compact(valueInput.value));
    selected = key;
    dirty = false;
    hint.textContent = 'Saved to localStorage.';
    hint.className = 'dt-hint ok';
    render();
    changed();
  });
  container.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-add]')) open(null);
    else if (target.closest('[data-delete]') && selected !== null) {
      localStorage.removeItem(selected);
      selected = null;
      editor.hidden = true;
      render();
      changed();
    } else if (target.closest('[data-clear-all]')) {
      localStorage.clear();
      selected = null;
      editor.hidden = true;
      render();
      changed();
    } else if (target.closest('[data-restart]')) {
      o.onRestart();
    }
  });

  // Pick up changes made elsewhere (the console, the station itself) while visible.
  let timer: ReturnType<typeof setInterval> | undefined;
  render();
  return {
    show() {
      render();
      clearInterval(timer);
      timer = setInterval(() => {
        if (JSON.stringify(entries()) !== snapshot) {
          render();
          if (!dirty && selected !== null && localStorage.getItem(selected) !== null) valueInput.value = pretty(localStorage.getItem(selected)!);
        }
      }, 1000);
    },
    hide() {
      clearInterval(timer);
    },
    /** Opens a key as clicking its row does, if it's still stored. For the duck's "Show me". */
    select(key: string) {
      if (localStorage.getItem(key) !== null) open(key);
    },
  };
}
