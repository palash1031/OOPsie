// The in-game Network panel: every request the station makes (and the files it
// loads), with headers, payload and response. The ground station reports them.
//
// The list fills the panel until you pick a request; then its details open
// under it. Failed requests are red, as in Chrome. When some are out of view
// (below the fold, or hidden by the type filter), a red pill on the list's lower
// edge says how many and takes you to the newest. It's solid red, and pulses a
// few times, for a kind of failure (method, path and status) you haven't looked
// at yet. Once you've opened one, or scrolled down to them, it turns to a quiet
// tint, and that request's retries don't set it off again.
import { $, html, reducedMotion } from '../../ui/dom';
import { icon, iconPath } from '../../ui/icons';
import { isFailed, type DevtoolsStore, type NetworkEntry } from './capture';
import type { Panel } from './consolePanel';

type Filter = 'all' | 'fetch' | 'script' | 'stylesheet';
type DetailTab = 'headers' | 'payload' | 'response';

const nameOf = (entry: NetworkEntry) => entry.path.split('/').pop() || entry.path;
/** Retries of the same request are one kind of failure. */
const kindOf = (entry: NetworkEntry) => entry.method + ' ' + entry.path + ' ' + entry.status;
const plural = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');
const ARROW_DOWN = 'M12 5v14M6 13l6 6 6-6';

function pretty(body: string | null): string {
  if (body === null || body === '') return '';
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export interface NetworkPanel extends Panel {
  /** Selects a request and opens its details, switching the type filter if it hides the request. */
  select(id: number): void;
}

export function mountNetwork(container: HTMLElement, store: DevtoolsStore): NetworkPanel {
  container.innerHTML = html`
    <div class="dt-network">
      <div class="dt-toolbar">
        <button type="button" class="dt-icon-btn" data-clear title="Clear network log" aria-label="Clear network log">${icon('cross', 16, 2.2)}</button>
        <div class="dt-seg" role="group" aria-label="Request types">
          <button type="button" data-filter="all" aria-pressed="true">All</button>
          <button type="button" data-filter="fetch" aria-pressed="false">Fetch</button>
          <button type="button" data-filter="script" aria-pressed="false">JS</button>
          <button type="button" data-filter="stylesheet" aria-pressed="false">CSS</button>
        </div>
        <span class="dt-count" data-count></span>
      </div>
      <div class="dt-net" data-net>
        <div class="dt-net-list">
          <button type="button" class="dt-pill dt-net-alarm" data-net-alarm title="Show the newest failed request" hidden><span class="dt-pill-icon" data-alarm-icon></span><span data-alarm-text></span></button>
          <div class="dt-net-table" role="table" aria-label="Requests">
            <div class="dt-net-head" role="row"><span role="columnheader">Name</span><span role="columnheader">Method</span><span role="columnheader">Status</span><span role="columnheader">Type</span><span role="columnheader">Time</span></div>
            <div class="dt-net-rows" data-rows></div>
          </div>
        </div>
        <div class="dt-net-detail" data-detail></div>
      </div>
    </div>`.value;

  const net = $(container, '[data-net]');
  const rows = $(container, '[data-rows]');
  const detail = $(container, '[data-detail]');
  const count = $(container, '[data-count]');
  const alarm = $<HTMLButtonElement>(container, '[data-net-alarm]');
  const alarmIcon = $(container, '[data-alarm-icon]');
  const alarmText = $(container, '[data-alarm-text]');
  let filter: Filter = 'all';
  let selected: number | null = null;
  let tab: DetailTab = 'headers';
  let visible = false;
  let dirty = true;
  /** Follow new requests as they come in: on once the player has scrolled to the end of the list. */
  let follow = false;
  /** Kinds of failure the player has had on screen, or opened. */
  const seen = new Set<string>();

  const shown = (entry: NetworkEntry) => filter === 'all' || entry.type === filter;
  const syncFilter = () => {
    for (const button of container.querySelectorAll<HTMLElement>('[data-filter]')) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  };
  const rowHtml = (entry: NetworkEntry) => html`
    <button type="button" role="row" class="dt-net-row${isFailed(entry) ? ' bad' : ''}${entry.restored ? ' restored' : ''}${entry.id === selected ? ' selected' : ''}" data-id="${entry.id}" aria-current="${String(entry.id === selected)}">
      <span role="cell" class="dt-net-name" title="${entry.url}">${nameOf(entry)}</span>
      <span role="cell">${entry.method}</span>
      <span role="cell" class="dt-net-status">${entry.status}</span>
      <span role="cell">${entry.type}</span>
      <span role="cell">${entry.duration} ms</span>
    </button>`;

  // ---------- The cue: failed requests out of view ----------
  let alarmShape = '';
  /** With `scrolled`, the failed rows now on screen were brought there by scrolling: they've been seen. */
  const updateCue = (scrolled = false) => {
    if (!visible || !rows.clientHeight) return;
    // Only this run's failures: restored ones are from before a restart, like the tab's badge.
    const failed = new Map<string, NetworkEntry>();
    for (const entry of store.network) if (isFailed(entry) && !entry.restored) failed.set(String(entry.id), entry);
    const top = rows.scrollTop;
    const bottom = top + rows.clientHeight;
    const looking = document.visibilityState === 'visible';
    let below = 0;
    let fresh = false;
    for (const row of rows.children as HTMLCollectionOf<HTMLElement>) {
      const entry = failed.get(row.dataset.id ?? '');
      if (!entry) continue;
      failed.delete(row.dataset.id!);
      const middle = row.offsetTop + row.offsetHeight / 2;
      if (middle > bottom) {
        below += 1;
        if (!seen.has(kindOf(entry))) fresh = true;
      } else if (scrolled && middle >= top && looking) {
        seen.add(kindOf(entry));
      }
    }
    // What's left is hidden by the type filter.
    const filtered = failed.size;
    for (const entry of failed.values()) if (!seen.has(kindOf(entry))) fresh = true;
    const total = below + filtered;
    alarm.hidden = total === 0;
    if (!total) return;
    alarm.classList.toggle('fresh', fresh);
    const shape = below ? 'below' : 'filtered';
    if (shape !== alarmShape) {
      alarmIcon.innerHTML = (below ? iconPath(ARROW_DOWN, 14, 2.6) : icon('alert', 14, 2.2)).value;
      alarmShape = shape;
    }
    alarmText.textContent = plural(total, 'failed request') + (below ? '' : ' hidden by filter');
    alarm.setAttribute('aria-label', plural(total, 'failed request') + (below ? ' below' : ' hidden by the type filter') + '. Show the newest.');
  };

  const focusedRow = (): string | null => {
    const active = (container.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
    return active && rows.contains(active) ? (active.dataset.id ?? null) : null;
  };
  const renderRows = () => {
    const focusId = focusedRow();
    const list = store.network.filter(shown);
    rows.innerHTML = list.length
      ? html`${list.map(rowHtml)}`.value
      : html`<p class="dt-empty">No requests yet. They show up here as the station makes them.</p>`.value;
    count.textContent = plural(list.length, 'request');
    // Re-rendering replaces the rows: keep keyboard focus where it was.
    if (focusId) rows.querySelector<HTMLElement>('[data-id="' + focusId + '"]')?.focus({ preventScroll: true });
    if (visible && follow && selected === null) rows.scrollTop = rows.scrollHeight;
    updateCue();
  };

  const headerList = (headers: [string, string][]) =>
    headers.length
      ? html`<dl class="dt-headers">${headers.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`
      : html`<p class="dt-empty">None</p>`;
  const renderDetail = () => {
    const entry = selected === null ? undefined : store.network.find((e) => e.id === selected);
    if (!entry) selected = null;
    net.classList.toggle('open', !!entry);
    if (!entry) {
      detail.innerHTML = html`<p class="dt-net-hint">Select a request to see its headers, payload and response.</p>`.value;
      return;
    }
    const body =
      tab === 'headers'
        ? html`
            <h4>General</h4>
            <dl class="dt-headers">
              <div><dt>Request URL</dt><dd>${entry.url}</dd></div>
              <div><dt>Request Method</dt><dd>${entry.method}</dd></div>
              <div><dt>Status Code</dt><dd><span class="dt-dot ${isFailed(entry) ? 'bad' : 'ok'}"></span>${entry.status} ${entry.statusText}</dd></div>
            </dl>
            <h4>Response Headers</h4>${headerList(entry.responseHeaders)}
            <h4>Request Headers</h4>${headerList(entry.requestHeaders)}`
        : tab === 'payload'
          ? entry.requestBody === null
            ? html`<p class="dt-empty">This request has no payload.</p>`
            : html`<pre class="dt-body">${pretty(entry.requestBody)}</pre>`
          : html`<pre class="dt-body">${pretty(entry.responseBody) || ' '}</pre>`;
    detail.innerHTML = html`
      <div class="dt-subtabs">
        <button type="button" class="dt-detail-close" data-detail-close title="Close" aria-label="Close request details">${icon('cross', 14, 2.4)}</button>
        <div class="dt-subtabs-list" role="tablist" aria-label="Request details">
          ${(['headers', 'payload', 'response'] as DetailTab[]).map(
            (t) => html`<button type="button" role="tab" aria-selected="${String(t === tab)}" data-detail-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`,
          )}
        </div>
        <span class="dt-subtabs-name mono">${nameOf(entry)}</span>
      </div>
      <div class="dt-detail-body">${body}</div>`.value;
  };

  /** Scrolls the list just enough to show `row`. */
  const reveal = (row: HTMLElement, smooth = false) => {
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    let to = rows.scrollTop;
    if (top < to) to = top;
    else if (bottom > to + rows.clientHeight) to = bottom - rows.clientHeight;
    if (to === rows.scrollTop) return;
    if (smooth && !reducedMotion()) rows.scrollTo({ top: to, behavior: 'smooth' });
    else rows.scrollTop = to;
  };

  const select = (id: number, o: { focus?: boolean; smooth?: boolean } = {}) => {
    const entry = store.network.find((e) => e.id === id);
    selected = id;
    if (entry && !shown(entry)) {
      filter = 'all';
      syncFilter();
    }
    if (entry && isFailed(entry)) seen.add(kindOf(entry));
    renderDetail(); // opens the details first, so the list has its final height
    renderRows();
    const row = rows.querySelector<HTMLElement>('.selected');
    if (row && visible) reveal(row, o.smooth);
    if (row && o.focus) row.focus({ preventScroll: true });
    updateCue();
  };
  const close = () => {
    const id = selected;
    selected = null;
    renderDetail();
    renderRows();
    rows.querySelector<HTMLElement>('[data-id="' + id + '"]')?.focus({ preventScroll: true });
  };

  container.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const row = target.closest<HTMLElement>('.dt-net-row');
    const filterButton = target.closest<HTMLElement>('[data-filter]');
    const detailTab = target.closest<HTMLElement>('[data-detail-tab]');
    if (row) select(Number(row.dataset.id));
    else if (target.closest('[data-net-alarm]')) {
      const newest = store.network.findLast((e) => isFailed(e) && !e.restored);
      if (newest) select(newest.id, { focus: true, smooth: true });
    } else if (target.closest('[data-detail-close]')) {
      close();
    } else if (filterButton) {
      filter = filterButton.dataset.filter as Filter;
      syncFilter();
      renderRows();
    } else if (detailTab) {
      tab = detailTab.dataset.detailTab as DetailTab;
      renderDetail();
      container.querySelector<HTMLElement>('[data-detail-tab="' + tab + '"]')?.focus();
    } else if (target.closest('[data-clear]')) {
      store.clear('network');
    }
  });
  // Up and down walk the list, as in Chrome.
  rows.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const row = (event.target as HTMLElement).closest<HTMLElement>('.dt-net-row');
    const next = (event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling) as HTMLElement | null | undefined;
    if (!next?.dataset.id) return;
    event.preventDefault();
    select(Number(next.dataset.id), { focus: true });
  });

  let frame = 0;
  rows.addEventListener('scroll', () => {
    follow = rows.scrollTop + rows.clientHeight >= rows.scrollHeight - 4;
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        updateCue(true);
      });
    }
  });
  // The list's height changes when the details open or close, and with the window.
  new ResizeObserver(() => updateCue()).observe(rows);

  store.subscribe((topic, entry) => {
    if (topic !== 'network') return;
    if (!entry) selected = null;
    if (!visible) {
      dirty = true;
      return;
    }
    if (!entry) renderDetail();
    renderRows();
  });
  renderRows();
  renderDetail();

  return {
    show() {
      visible = true;
      if (dirty) {
        renderDetail();
        renderRows();
        dirty = false;
      }
      const row = selected === null ? null : rows.querySelector<HTMLElement>('.selected');
      if (row) reveal(row);
      else if (follow) rows.scrollTop = rows.scrollHeight;
      updateCue();
    },
    hide() {
      visible = false;
    },
    select(id) {
      select(id);
    },
  };
}
