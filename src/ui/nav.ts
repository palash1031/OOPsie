// The minimal navbar (menu button, a clock, an optional chip), the menu drawer,
// and modal dialogs.
import { $, html, type Raw } from './dom';
import { icon, type IconName } from './icons';
import { onSoundChange, play, setSoundEnabled, soundEnabled } from './sound';

export type ClockTone = 'gold' | 'red' | 'dim' | 'white';

export interface NavOptions {
  clockLabel?: string;
  clock?: string;
  clockTone?: ClockTone;
  pulse?: boolean;
  right?: Raw | null;
}

export function navHtml(o: NavOptions = {}): Raw {
  return html`
    <header class="nav">
      <div class="nav-inner">
        <button type="button" class="menu-btn clip-8" aria-label="Menu" aria-expanded="false" data-menu-open>
          ${icon('menu', 24, 2.4)}
        </button>
        ${o.clock !== undefined
          ? html`<div class="nav-clock">
              <span class="nav-clock-label" data-clock-label>${o.clockLabel ?? ''}</span>
              <span class="nav-clock-time tone-${o.clockTone ?? 'gold'}${o.pulse ? ' pulse' : ''}" data-clock>${o.clock}</span>
            </div>`
          : html`<span></span>`}
        <div class="nav-right">${o.right ?? ''}</div>
      </div>
    </header>`;
}

export interface MenuItem {
  id: string;
  label: string;
  icon: IconName;
  danger?: boolean;
}

const HOW_TO_PLAY = html`
  <ol class="howto-list">
    <li><strong>A page lands.</strong> Something on Station Localhost is broken, and you're on call.</li>
    <li><strong>Investigate</strong> with the DevTools next to the module: Elements, Console, Network, Application. The crew talks in the Console. Your browser’s own DevTools (<kbd>⌥⌘I</kbd> or <kbd>F12</kbd>) work too.</li>
    <li><strong>Fix it</strong> in Sources, where the station’s code lives, or in its stored data under Application. Saving a file restarts the station with your change.</li>
    <li><strong>Open your PR</strong> once the symptom is gone. It deploys your saved files and stored data, then hidden checks run. Console patches don't ship.</li>
    <li><strong>Get ranked</strong> from Intern to Principal on how clean your fix was and how fast you shipped it. Each duck hint adds a minute. Close as won’t fix and you’re Fired.</li>
  </ol>`;

/**
 * Wires the menu button in `scope` to a drawer. Built-in items: How to play, and
 * the sound toggle. Extra items call onSelect with their id.
 */
export function bindMenu(scope: HTMLElement, items: MenuItem[], onSelect: (id: string) => void): void {
  const opener = scope.querySelector<HTMLButtonElement>('[data-menu-open]');
  if (!opener) return;
  const drawer = document.createElement('div');
  drawer.className = 'drawer-layer';
  drawer.hidden = true;
  const soundItem = () => html`<li><button type="button" class="drawer-item" data-item="sound" aria-pressed="${String(soundEnabled())}">
      ${icon(soundEnabled() ? 'soundOn' : 'soundOff')}<span>Sound: ${soundEnabled() ? 'on' : 'off'}</span></button></li>`;
  const render = () => {
    drawer.innerHTML = html`
      <div class="drawer-scrim" data-close></div>
      <nav class="drawer" aria-label="Menu">
        <div class="drawer-head">
          <span class="drawer-title">OOPsie</span>
          <button type="button" class="icon-btn" aria-label="Close menu" data-close>${icon('close', 22)}</button>
        </div>
        <ul class="drawer-list">
          <li><button type="button" class="drawer-item" data-item="howto">${icon('book')}<span>How to play</span></button></li>
          ${soundItem()}
          ${items.map((item) => html`<li><button type="button" class="drawer-item${item.danger ? ' danger' : ''}" data-item="${item.id}">${icon(item.icon)}<span>${item.label}</span></button></li>`)}
        </ul>
        <p class="drawer-foot">Station Localhost on-call. One incident a day, paged at midnight.</p>
      </nav>`.value;
  };
  render();
  scope.appendChild(drawer);

  const close = () => {
    drawer.hidden = true;
    opener.setAttribute('aria-expanded', 'false');
    opener.focus();
  };
  opener.addEventListener('click', () => {
    play('tap');
    render();
    drawer.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    drawer.querySelector<HTMLElement>('.drawer-item')?.focus();
  });
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  drawer.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-close]')) return close();
    const item = target.closest<HTMLElement>('[data-item]')?.dataset.item;
    if (!item) return;
    play('tap');
    if (item === 'sound') {
      void setSoundEnabled(!soundEnabled());
      return;
    }
    close();
    if (item === 'howto') void openModal(scope, { title: 'How to play', body: HOW_TO_PLAY, actions: [{ id: 'ok', label: 'Got it', kind: 'primary' }] });
    else onSelect(item);
  });
  onSoundChange(() => {
    if (!drawer.hidden) {
      const focused = drawer.querySelector('[data-item="sound"]') === drawer.ownerDocument.activeElement;
      render();
      if (focused) drawer.querySelector<HTMLElement>('[data-item="sound"]')?.focus();
    }
  });
}

export interface ModalAction {
  id: string;
  label: string;
  kind?: 'primary' | 'danger' | 'ghost';
}

let modalCount = 0;

/** Shows a modal dialog in `scope`; resolves with the chosen action id, or null if dismissed. */
export function openModal(scope: HTMLElement, o: { title: string; body: Raw; actions: ModalAction[] }): Promise<string | null> {
  const id = 'modal-title-' + ++modalCount;
  const layer = document.createElement('div');
  layer.className = 'modal-layer';
  layer.innerHTML = html`
    <div class="modal-scrim" data-dismiss></div>
    <div class="modal clip-16" role="dialog" aria-modal="true" aria-labelledby="${id}">
      <h2 class="modal-title" id="${id}">${o.title}</h2>
      <div class="modal-body">${o.body}</div>
      <div class="modal-actions">
        ${o.actions.map((a) => html`<button type="button" class="btn ${a.kind === 'primary' ? 'btn-primary btn-sm' : a.kind === 'danger' ? 'btn-danger' : 'btn-ghost'}" data-action="${a.id}">${a.label}</button>`)}
      </div>
    </div>`.value;
  const previous = (scope.getRootNode() as ShadowRoot | Document).activeElement as HTMLElement | null;
  scope.appendChild(layer);
  $<HTMLElement>(layer, '[data-action]').focus();
  return new Promise((resolve) => {
    const done = (value: string | null) => {
      layer.remove();
      previous?.focus?.();
      resolve(value);
    };
    layer.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('[data-dismiss]')) return done(null);
      const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action) done(action);
    });
    layer.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') done(null);
      if (event.key === 'Tab') {
        // Keep focus inside the dialog.
        const focusable = [...layer.querySelectorAll<HTMLElement>('button')];
        const index = focusable.indexOf((scope.getRootNode() as ShadowRoot).activeElement as HTMLElement);
        const next = event.shiftKey ? index - 1 : index + 1;
        if (next < 0 || next >= focusable.length) {
          event.preventDefault();
          focusable[(next + focusable.length) % focusable.length].focus();
        }
      }
    });
  });
}
