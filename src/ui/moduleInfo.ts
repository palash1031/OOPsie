// The module info read. After a shipped shift, clicking any module on the
// station (its hull or its card) focuses it: the station turns and zooms so the
// module sits on a fixed spot on the left (station3d.ts), the other cards dim,
// and this compact read pops in beside it, always in the same place, on a short
// tether from the module. It says what the module does, who looks after it, two
// numbers, a fun fact, and how it's doing today. Clicking another module turns
// the station to that one and swaps the read. Escape, ×, or a click anywhere
// else closes it, and the station eases back to where the player had it; that
// click still does whatever it does (the menu, See the debrief). A drag on the
// station closes it too and hands the player control. The copy lives in modules.ts.
import { html, reducedMotion, type Raw } from './dom';
import { icon } from './icons';
import { MODULE_COPY, STATUS_COPY, TONE_AFTER, type ModuleTone } from './modules';
import { play } from './sound';
import { DRAG_PX, MODULES, type ModuleKey } from './station3d';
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
      <h2 class="mi-title" id="${TITLE_ID}">${name}</h2>
      <span class="mi-chip" data-mi-status>${status.tone === 'repaired' ? icon('check', 15, 3) : html`<span class="mi-dot"></span>`}${status.label}</span>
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
  /** A box laid exactly over the station: the read is pinned inside it, beside the focus spot (theme.css). */
  dock: HTMLElement;
  /** Holds the station; hovering a module there lights up its card. */
  scope: HTMLElement;
  /** The station's callout card for a module: marked while its read is open, and where focus goes back to. */
  card(key: ModuleKey): HTMLElement | null;
  status(key: ModuleKey): ModuleStatus;
  /** Turns the station so `key` sits on the focus spot (Station.focus). */
  focus(key: ModuleKey): void;
  /** Turns it back to where the player had it (Station.unfocus). */
  unfocus(): void;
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

  /** Pops the read in once the station has turned the module into place. With reduced motion it's just there. */
  const popIn = (el: HTMLElement) => {
    el.classList.remove('mi-in');
    if (reducedMotion()) return;
    void el.offsetWidth; // restart the animation
    el.classList.add('mi-in');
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

  // A click anywhere but the read closes it, unless it's on a module: that focuses the module instead (the
  // station handles it). What counts is where the press started, since the hull redraws under a moving
  // pointer and the click lands on whatever's common to both ends. A press that moves DRAG_PX or more is a
  // drag, not a click: on the station, a drag closes it anyway (onRelease). The click isn't stopped, so
  // whatever else it does (the menu, See the debrief, Practice run) still happens.
  const onModule = (path: EventTarget[]) => path.some((n) => n instanceof Element && n.matches('[data-hot], .callout[data-inspect]'));
  let press: { x: number; y: number; inside: boolean } | null = null;
  const onPress = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    const path = event.composedPath();
    press = { x: event.clientX, y: event.clientY, inside: (!!panel && path.includes(panel)) || onModule(path) };
  };
  const onClickAway = (event: MouseEvent) => {
    const p = press;
    press = null;
    if (!panel) return;
    const path = event.composedPath();
    if (event.detail > 0) {
      // A pointer click: where it started decides, and a drag isn't a click. No press seen means it's the
      // click that opened the read.
      if (!p || p.inside || Math.hypot(event.clientX - p.x, event.clientY - p.y) >= DRAG_PX) return;
    } else if (path.includes(panel) || onModule(path)) return; // a click from the keyboard
    close();
  };
  const listen = (on: boolean) => {
    const method = on ? 'addEventListener' : 'removeEventListener';
    press = null;
    doc[method]('keydown', onKey as EventListener);
    doc[method]('pointerdown', onPress as EventListener, true);
    doc[method]('click', onClickAway as EventListener);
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
      listen(true);
      o.dock.replaceChildren(panel);
    }
    if (key !== current) {
      // Another module: the station turns to it, and the read pops back in with its copy when it lands.
      o.focus(key);
      panel.dataset.moduleInfo = key;
      panel.dataset.tone = status.tone;
      panel.innerHTML = moduleInfoHtml(key, status).value;
      panel.scrollTop = 0;
      current = key;
      mark();
      popIn(panel);
    }
    play('tap');
    panel.focus({ preventScroll: true });
    // The whole station frame in view: the module, its card and the read.
    const box = o.dock.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) o.dock.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function close() {
    if (!panel) return;
    const leaving = panel;
    const key = current;
    panel = null;
    current = null;
    mark();
    o.unfocus(); // a no-op when the player already took the station back (a drag), which is what closed it
    listen(false);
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
      listen(false);
      light(null);
      panel = null;
      current = null;
      o.dock.replaceChildren();
    },
  };
}
