// How the in-game console shows values: Chrome-style previews ({a: 1, b: 'x'}),
// format strings (%c, %s, %o...), and objects you can expand.
import { html, type Raw } from '../../ui/dom';

const isElement = (value: unknown): value is Element => typeof Element !== 'undefined' && value instanceof Element;

function keysOf(value: object): string[] {
  try {
    return Object.keys(value);
  } catch {
    return [];
  }
}

function read(object: any, key: string): unknown {
  try {
    return object[key];
  } catch (error) {
    return error;
  }
}

function tagOf(el: Element): string {
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
}

/** One-line text preview, as Chrome writes it. Strings are bare at the top level and quoted inside objects. */
export function preview(value: unknown, depth = 0): string {
  if (typeof value === 'string') return depth === 0 ? value : "'" + value + "'";
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (typeof value === 'bigint') return value + 'n';
  if (typeof value === 'boolean' || value === null || value === undefined) return String(value);
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return 'ƒ ' + (value.name || 'anonymous') + '()';
  if (value instanceof Error) return value.name + ': ' + value.message;
  if (isElement(value)) return '<' + tagOf(value) + '>';
  if (value instanceof Promise) return 'Promise';
  if (Array.isArray(value)) {
    if (depth > 1) return 'Array(' + value.length + ')';
    return '[' + value.slice(0, 8).map((v) => preview(v, depth + 1)).join(', ') + (value.length > 8 ? ', …' : '') + ']';
  }
  if (typeof value === 'object') {
    if (depth > 1) return '{…}';
    const keys = keysOf(value);
    return '{' + keys.slice(0, 6).map((k) => k + ': ' + preview(read(value, k), depth + 1)).join(', ') + (keys.length > 6 ? ', …' : '') + '}';
  }
  return String(value);
}

/** Same as preview(), as colored markup. */
function previewHtml(value: unknown, depth: number): Raw {
  if (typeof value === 'string') return depth === 0 ? html`<span class="v-text">${value}</span>` : html`<span class="v-str">'${value}'</span>`;
  if (typeof value === 'number' || typeof value === 'bigint') return html`<span class="v-num">${preview(value)}</span>`;
  if (typeof value === 'boolean') return html`<span class="v-bool">${String(value)}</span>`;
  if (value === null || value === undefined) return html`<span class="v-null">${String(value)}</span>`;
  if (typeof value === 'symbol') return html`<span class="v-str">${value.toString()}</span>`;
  if (typeof value === 'function') return html`<span class="v-fn"><i>ƒ</i> ${value.name || 'anonymous'}()</span>`;
  if (value instanceof Error) return html`<span class="v-err">${value.name}: ${value.message}</span>`;
  if (isElement(value)) return html`<span class="v-tag">&lt;${tagOf(value)}&gt;</span>`;
  if (value instanceof Promise) return html`<span class="v-dim">Promise</span>`;
  if (Array.isArray(value)) {
    if (depth > 1) return html`<span class="v-dim">Array(${value.length})</span>`;
    return html`<span class="v-dim">(${value.length})</span> [${value.slice(0, 8).map((v, i) => html`${i ? ', ' : ''}${previewHtml(v, depth + 1)}`)}${value.length > 8 ? ', …' : ''}]`;
  }
  if (typeof value === 'object') {
    if (depth > 1) return html`{…}`;
    const keys = keysOf(value);
    return html`{${keys.slice(0, 6).map((k, i) => html`${i ? ', ' : ''}<span class="v-key">${k}</span>: ${previewHtml(read(value, k), depth + 1)}`)}${keys.length > 6 ? ', …' : ''}}`;
  }
  return html`${String(value)}`;
}

const expandable = (value: unknown) =>
  value !== null && (typeof value === 'object' || typeof value === 'function') && !isElement(value) && !(value instanceof Promise);

/** A value you can expand to see its properties. */
export function valueNode(value: unknown, depth = 1): HTMLElement {
  const node = document.createElement('span');
  node.className = 'v-node';
  if (!expandable(value)) {
    node.innerHTML = previewHtml(value, depth).value;
    return node;
  }
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'v-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Expand');
  toggle.innerHTML = typeof value === 'function' ? previewHtml(value, depth).value : previewHtml(value, 1).value;
  const children = document.createElement('div');
  children.className = 'v-children';
  children.hidden = true;
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    children.hidden = !open;
    if (open && !children.childElementCount) {
      if (typeof value === 'function') {
        const source = document.createElement('pre');
        source.className = 'v-source';
        source.textContent = Function.prototype.toString.call(value);
        children.append(source);
        return;
      }
      const keys = Array.isArray(value) ? [...keysOf(value), 'length'] : keysOf(value as object);
      for (const key of keys) {
        const row = document.createElement('div');
        row.className = 'v-prop';
        row.innerHTML = html`<span class="v-key">${key}</span>: `.value;
        row.append(valueNode(read(value, key), 2));
        children.append(row);
      }
      if (!keys.length) children.innerHTML = '<span class="v-dim">No properties</span>';
    }
    if (open) requestAnimationFrame(() => children.scrollIntoView({ block: 'nearest' }));
  });
  node.append(toggle, children);
  return node;
}

const SAFE_STYLE = /^(color|background|background-color|font-weight|font-style|font-size|text-decoration)$/;

function safeStyle(css: string): string {
  return css
    .split(';')
    .map((rule) => rule.split(':').map((part) => part.trim()))
    .filter(([prop, val]) => prop && val && SAFE_STYLE.test(prop.toLowerCase()) && !/url\(|expression/i.test(val))
    .map(([prop, val]) => (prop === 'font-size' ? 'font-size:' + Math.min(22, Math.max(10, parseFloat(val) || 13)) + 'px' : prop + ':' + val))
    .join(';');
}

/** Renders console.log arguments, applying format specifiers the way Chrome does. */
export function renderArgs(args: unknown[]): DocumentFragment {
  const out = document.createDocumentFragment();
  let rest = args;
  const text = (value: string, style = '') => {
    const span = document.createElement('span');
    if (style) span.setAttribute('style', safeStyle(style));
    span.textContent = value;
    out.append(span);
  };
  if (typeof args[0] === 'string' && /%[sdifoOc%]/.test(args[0])) {
    const format = args[0];
    rest = args.slice(1);
    let style = '';
    let last = 0;
    const pattern = /%([sdifoOc%])/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(format))) {
      if (match.index > last) text(format.slice(last, match.index), style);
      last = pattern.lastIndex;
      const spec = match[1];
      if (spec === '%') text('%', style);
      else if (!rest.length) text(match[0], style);
      else {
        const arg = rest[0];
        rest = rest.slice(1);
        if (spec === 'c') style = String(arg);
        else if (spec === 's') text(typeof arg === 'string' ? arg : preview(arg), style);
        else if (spec === 'd' || spec === 'i') text(String(parseInt(String(arg), 10)), style);
        else if (spec === 'f') text(String(parseFloat(String(arg))), style);
        else out.append(valueNode(arg));
      }
    }
    if (last < format.length) text(format.slice(last), style);
  } else if (typeof args[0] === 'string') {
    text(args[0]);
    rest = args.slice(1);
  } else if (args.length) {
    out.append(valueNode(args[0]));
    rest = args.slice(1);
  }
  for (const arg of rest) {
    text(' ');
    if (typeof arg === 'string') text(arg);
    else out.append(valueNode(arg));
  }
  return out;
}

/** Plain text for an entry: what the filter matches and what survives a restart. */
export function argsText(args: unknown[]): string {
  if (typeof args[0] === 'string' && /%[sdifoOc%]/.test(args[0])) {
    let rest = args.slice(1);
    const head = args[0].replace(/%([sdifoOc%])/g, (all, spec: string) => {
      if (spec === '%') return '%';
      if (!rest.length) return all;
      const arg = rest[0];
      rest = rest.slice(1);
      return spec === 'c' ? '' : preview(arg);
    });
    return [head, ...rest.map((a) => preview(a))].join(' ');
  }
  return args.map((a) => preview(a)).join(' ');
}

/** A console result: strings quoted, like Chrome's ‹· 'text'. */
export function resultNode(value: unknown): HTMLElement {
  if (typeof value === 'string') {
    const span = document.createElement('span');
    span.className = 'v-str';
    span.textContent = "'" + value + "'";
    return span;
  }
  if (value === undefined) {
    const span = document.createElement('span');
    span.className = 'v-null';
    span.textContent = 'undefined';
    return span;
  }
  return valueNode(value);
}

