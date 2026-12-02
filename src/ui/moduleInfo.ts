// The module info panel. After a shipped shift, clicking any module on the
// station (its hull or its card) opens a short read about it: what it does, who
// looks after it, two numbers, a fun fact, and how it's doing today. The panel
// docks over the station's middle band, on the side away from the module's
// card, so the module stays in view. Clicking another module swaps it; Escape
// or × closes it. The copy lives in modules.ts.
import { html, reducedMotion, type Raw } from './dom';
import { icon, iconPath, MODULE_ICONS } from './icons';
import { MODULE_COPY, STATUS_COPY, TONE_AFTER, type ModuleTone } from './modules';
import { play } from './sound';
import { MODULES, type ModuleKey } from './station3d';
import type { Outcome } from './stats';

/** An incident that hit a module. Only today's is passed so far; a daily rotation can pass a log. */
export interface ModuleIncident {
  module: ModuleKey;
  number: number;
  /** Shift day, YYYY-MM-DD. */
  day: string;
  outcome: Outcome;
}

export interface ModuleStatus {
  tone: ModuleTone;
  /** The chip: "Nominal", "Repaired today", "Still limping". */
  label: string;
  /** The "Today" line. */
  today: string;
}

/** How a module is doing on `day`, from the incidents that hit it (the latest one counts). */
export function moduleStatus(key: ModuleKey, incidents: readonly ModuleIncident[], day: string): ModuleStatus {
  const hit = incidents.filter((i) => i.module === key && i.day === day).at(-1);
  const tone: ModuleTone = hit ? TONE_AFTER[hit.outcome] : 'nominal';
  return { tone, label: STATUS_COPY[tone].label, today: STATUS_COPY[tone].today(hit?.number ?? 0) };
}

const TITLE_ID = 'module-info-title';
const PANEL_ID = 'module-info';

export function moduleInfoHtml(key: ModuleKey, status: ModuleStatus): Raw {
  const name = MODULES.find((m) => m.key === key)?.name ?? key;
  const copy = MODULE_COPY[key];
  return html`
    <div class="mi-head">
      <span class="mi-icon" aria-hidden="true">${iconPath(MODULE_ICONS[key], 30, 2)}</span>
      <div class="mi-titles">
        <h2 class="mi-title" id="${TITLE_ID}">${name}</h2>
        <span class="mi-chip" data-mi-status>${status.tone === 'repaired' ? icon('check', 15, 3) : html`<span class="mi-dot"></span>`}${status.label}</span>
      </div>
      <button type="button" class="mi-close" aria-label="Close" data-mi-close>${icon('close', 20, 2.4)}</button>
    </div>
    <p class="mi-does">${copy.does}</p>
    <div class="mi-stats">
      ${copy.stats.map((s) => html`<p class="mi-stat"><span class="mi-value">${s.value}</span> <span class="mi-label">${s.label}</span></p>`)}
    </div>
    <dl class="mi-facts">
      <div><dt>Owner</dt><dd>${copy.owner}</dd></div>
      <div><dt>Today</dt><dd data-mi-today>${status.today}</dd></div>
    </dl>
    <p class="mi-fun"><span class="mi-fun-tag">Fun fact</span> ${copy.fact}</p>`;
}

export interface ModuleInfoOptions {
  /** A box laid exactly over the station: the panel docks inside it. */
  dock: HTMLElement;
  /** Holds the station; hovering a module there lights up its card. */
  scope: HTMLElement;
  /** The station's callout card for a module: marked while its panel is open, and used to pick a side. */
  card(key: ModuleKey): HTMLElement | null;
  status(key: ModuleKey): ModuleStatus;
}

export interface ModuleInfo {
  open(key: ModuleKey): void;
  close(): void;
  destroy(): void;
}

export function createModuleInfo(o: ModuleInfoOptions): ModuleInfo {
  const doc = o.dock.ownerDocument;
  const root = o.dock.getRootNode() as Document | ShadowRoot;
  let panel: HTMLElement | null = null;
  let current: ModuleKey | null = null;
  let lit: HTMLElement | null = null;

  const mark = () => {
    for (const m of MODULES) {
      const card = o.card(m.key);
      if (!card) continue;
      card.setAttribute('aria-expanded', String(m.key === current));
      if (m.key === current) card.setAttribute('aria-controls', PANEL_ID);
      else card.removeAttribute('aria-controls');
    }
  };
  mark();

  /** The side away from the module's card, so the panel doesn't cover the module. */
  const sideFor = (key: ModuleKey): 'left' | 'right' => {
    const card = o.card(key)?.getBoundingClientRect();
    const dock = o.dock.getBoundingClientRect();
    return !card || card.left + card.width / 2 < dock.left + dock.width / 2 ? 'right' : 'left';
  };

  const animate = (el: HTMLElement, name: string) => {
    el.classList.remove('mi-in', 'mi-swap');
    void el.offsetWidth; // restart the animation
    el.classList.add(name);
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !panel || event.defaultPrevented) return;
    // The menu drawer and modal dialogs handle their own Escape.
    if (event.composedPath().some((n) => n instanceof Element && n.matches('.drawer-layer, .modal-layer'))) return;
    close();
  };

  const onClick = (event: MouseEvent) => {
    if ((event.target as Element).closest('[data-mi-close]')) {
      play('tap');
      close();
    }
  };

  function open(key: ModuleKey) {
    const status = o.status(key);
    if (!panel) {
      panel = doc.createElement('section');
      panel.className = 'module-info';
      panel.id = PANEL_ID;
      panel.tabIndex = -1;
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-labelledby', TITLE_ID);
      panel.addEventListener('click', onClick);
      doc.addEventListener('keydown', onKey);
      o.dock.replaceChildren(panel);
      panel.dataset.side = sideFor(key);
      animate(panel, 'mi-in');
    } else if (key !== current) {
      const side = sideFor(key);
      animate(panel, side === panel.dataset.side ? 'mi-swap' : 'mi-in');
      panel.dataset.side = side;
    }
    if (key !== current) {
      panel.dataset.moduleInfo = key;
      panel.dataset.tone = status.tone;
      panel.innerHTML = moduleInfoHtml(key, status).value;
      current = key;
      mark();
    }
    play('tap');
    panel.focus({ preventScroll: true });
    const box = panel.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) panel.scrollIntoView({ block: 'nearest' });
  }

  function close() {
    if (!panel) return;
    const leaving = panel;
    const key = current;
    panel = null;
    current = null;
    mark();
    doc.removeEventListener('keydown', onKey);
    // Focus goes back to the module's card, unless the player has already moved on.
    const active = root.activeElement;
    if (key && (!active || active === doc.body || leaving.contains(active))) o.card(key)?.focus({ preventScroll: true });
    // On its way out it's no longer the panel: no id, no module, nothing to focus or click.
    leaving.classList.add('mi-out');
    leaving.removeAttribute('id');
    delete leaving.dataset.moduleInfo;
    leaving.inert = true;
    setTimeout(() => leaving.remove(), reducedMotion() ? 0 : 180);
  }

  // Hovering a module's hull lights up its card, so it's clear what a click will open.
  const light = (card: HTMLElement | null) => {
    if (card === lit) return;
    lit?.classList.remove('mi-lit');
    card?.classList.add('mi-lit');
    lit = card;
  };
  const onMove = (event: PointerEvent) => {
    const key = event.buttons ? null : (event.target as Element).closest?.('[data-hot]')?.getAttribute('data-hot');
    light(key ? o.card(key as ModuleKey) : null);
  };
  const onLeave = () => light(null);
  o.scope.addEventListener('pointermove', onMove);
  o.scope.addEventListener('pointerleave', onLeave);

  return {
    open,
    close,
    destroy() {
      o.scope.removeEventListener('pointermove', onMove);
      o.scope.removeEventListener('pointerleave', onLeave);
      doc.removeEventListener('keydown', onKey);
      light(null);
      panel = null;
      current = null;
      o.dock.replaceChildren();
    },
  };
}
