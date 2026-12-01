// The in-game Network panel: every request the station makes (and the files it
// loads), with headers, payload and response. The ground station reports them.
import { $, html } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { DevtoolsStore, NetworkEntry } from './capture';
import type { Panel } from './consolePanel';

type Filter = 'all' | 'fetch' | 'script' | 'stylesheet';
type DetailTab = 'headers' | 'payload' | 'response';

const nameOf = (entry: NetworkEntry) => entry.path.split('/').pop() || entry.path;

function pretty(body: string | null): string {
  if (body === null || body === '') return '';
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export function mountNetwork(container: HTMLElement, store: DevtoolsStore): Panel & { select(id: number): void } {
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
      <div class="dt-net">
        <div class="dt-net-table" role="table" aria-label="Requests">
          <div class="dt-net-head" role="row"><span role="columnheader">Name</span><span role="columnheader">Method</span><span role="columnheader">Status</span><span role="columnheader">Type</span><span role="columnheader">Time</span></div>
          <div class="dt-net-rows" data-rows></div>
        </div>
        <div class="dt-net-detail" data-detail></div>
      </div>
    </div>`.value;

  const rows = $(container, '[data-rows]');
  const detail = $(container, '[data-detail]');
  const count = $(container, '[data-count]');
  let filter: Filter = 'all';
  let selected: number | null = null;
  let tab: DetailTab = 'headers';

  const shown = (entry: NetworkEntry) => filter === 'all' || entry.type === filter;
  const rowHtml = (entry: NetworkEntry) => html`
    <button type="button" role="row" class="dt-net-row${entry.status >= 400 ? ' bad' : ''}${entry.restored ? ' restored' : ''}${entry.id === selected ? ' selected' : ''}" data-id="${entry.id}">
      <span role="cell" class="dt-net-name" title="${entry.url}">${nameOf(entry)}</span>
      <span role="cell">${entry.method}</span>
      <span role="cell" class="dt-net-status">${entry.status}</span>
      <span role="cell">${entry.type}</span>
      <span role="cell">${entry.duration} ms</span>
    </button>`;
  const renderRows = () => {
    const list = store.network.filter(shown);
    rows.innerHTML = list.length
      ? html`${list.map(rowHtml)}`.value
      : html`<p class="dt-empty">No requests yet. They show up here as the station makes them.</p>`.value;
    count.textContent = list.length + (list.length === 1 ? ' request' : ' requests');
  };

  const headerList = (headers: [string, string][]) =>
    headers.length
      ? html`<dl class="dt-headers">${headers.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`
      : html`<p class="dt-empty">None</p>`;
  const renderDetail = () => {
    const entry = store.network.find((e) => e.id === selected);
    if (!entry) {
      detail.innerHTML = html`<p class="dt-empty">Select a request to see its headers, payload and response.</p>`.value;
      return;
    }
    const body =
      tab === 'headers'
        ? html`
            <h4>General</h4>
            <dl class="dt-headers">
              <div><dt>Request URL</dt><dd>${entry.url}</dd></div>
              <div><dt>Request Method</dt><dd>${entry.method}</dd></div>
              <div><dt>Status Code</dt><dd><span class="dt-dot ${entry.status >= 400 ? 'bad' : 'ok'}"></span>${entry.status} ${entry.statusText}</dd></div>
            </dl>
            <h4>Response Headers</h4>${headerList(entry.responseHeaders)}
            <h4>Request Headers</h4>${headerList(entry.requestHeaders)}`
        : tab === 'payload'
          ? entry.requestBody === null
            ? html`<p class="dt-empty">This request has no payload.</p>`
            : html`<pre class="dt-body">${pretty(entry.requestBody)}</pre>`
          : html`<pre class="dt-body">${pretty(entry.responseBody) || ' '}</pre>`;
    detail.innerHTML = html`
      <div class="dt-subtabs" role="tablist">
        ${(['headers', 'payload', 'response'] as DetailTab[]).map(
          (t) => html`<button type="button" role="tab" aria-selected="${String(t === tab)}" data-detail-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`,
        )}
        <span class="dt-subtabs-name mono">${nameOf(entry)}</span>
      </div>
      <div class="dt-detail-body">${body}</div>`.value;
  };

  const select = (id: number) => {
    selected = id;
    if (!shown(store.network.find((e) => e.id === id) ?? ({ type: 'fetch' } as NetworkEntry))) filter = 'all';
    for (const button of container.querySelectorAll<HTMLElement>('[data-filter]')) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    renderRows();
    renderDetail();
    rows.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  };

  container.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const row = target.closest<HTMLElement>('.dt-net-row');
    const filterButton = target.closest<HTMLElement>('[data-filter]');
    const detailTab = target.closest<HTMLElement>('[data-detail-tab]');
    if (row) select(Number(row.dataset.id));
    else if (filterButton) {
      filter = filterButton.dataset.filter as Filter;
      for (const button of container.querySelectorAll<HTMLElement>('[data-filter]')) button.setAttribute('aria-pressed', String(button === filterButton));
      renderRows();
    } else if (detailTab) {
      tab = detailTab.dataset.detailTab as DetailTab;
      renderDetail();
    } else if (target.closest('[data-clear]')) {
      store.clear('network');
    }
  });

  let visible = false;
  let dirty = true;
  store.subscribe((topic, entry) => {
    if (topic !== 'network') return;
    if (!entry) selected = null;
    if (!visible) {
      dirty = true;
      return;
    }
    renderRows();
    if (!entry) renderDetail();
  });
  renderRows();
  renderDetail();

  return {
    show() {
      visible = true;
      if (dirty) {
        renderRows();
        renderDetail();
        dirty = false;
      }
    },
    hide() {
      visible = false;
    },
    select,
  };
}
