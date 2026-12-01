// The in-game Elements panel: the module's live DOM. Expand and collapse
// elements; hover one to highlight it on the page. Read-only for now.
import { $, html, type Raw } from '../../ui/dom';
import type { Panel } from './consolePanel';

const INLINE_TEXT = 60;

function attrsHtml(el: Element): Raw {
  return html`${[...el.attributes].map((a) => html` <span class="t-attr">${a.name}</span>${a.value !== '' ? html`=<span class="t-val">"${a.value}"</span>` : ''}`)}`;
}

export function mountElements(container: HTMLElement, root: HTMLElement, highlight: HTMLElement): Panel {
  container.innerHTML = html`
    <div class="dt-elements">
      <div class="dt-toolbar"><span class="muted small">Live DOM of the module. Hover an element to find it on the page.</span></div>
      <div class="dt-tree" role="tree" aria-label="DOM tree" data-tree></div>
      <div class="dt-crumbs mono" data-crumbs></div>
    </div>`.value;

  const tree = $(container, '[data-tree]');
  const crumbs = $(container, '[data-crumbs]');
  const expanded = new Set<string>(['0', '0.0']);
  let selected: string | null = null;
  const nodes = new Map<string, Element>();

  const childElementsOf = (el: Element) => [...el.childNodes].filter((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent!.trim()));

  const render = () => {
    nodes.clear();
    const out: Raw[] = [];
    const walk = (el: Element, path: string, depth: number) => {
      nodes.set(path, el);
      const tag = el.tagName.toLowerCase();
      const kids = childElementsOf(el);
      const onlyText = kids.length === 1 && kids[0].nodeType === 3 && kids[0].textContent!.trim().length <= INLINE_TEXT;
      const open = expanded.has(path) && kids.length > 0 && !onlyText;
      const pad = 'padding-left:' + (8 + depth * 14) + 'px';
      const sel = path === selected ? ' selected' : '';
      const twisty = kids.length && !onlyText
        ? html`<button type="button" class="dt-twisty" data-toggle="${path}" aria-label="${open ? 'Collapse' : 'Expand'}" aria-expanded="${String(open)}">${open ? '▾' : '▸'}</button>`
        : html`<span class="dt-twisty-gap"></span>`;
      if (open) {
        out.push(html`<div class="dt-node${sel}" role="treeitem" aria-expanded="true" data-path="${path}" style="${pad}">${twisty}<span class="t-tag">&lt;${tag}</span>${attrsHtml(el)}<span class="t-tag">&gt;</span></div>`);
        kids.forEach((kid, i) => {
          if (kid.nodeType === 3) {
            out.push(html`<div class="dt-node text" style="padding-left:${8 + (depth + 1) * 14 + 16}px">"${kid.textContent!.trim()}"</div>`);
          } else walk(kid as Element, path + '.' + i, depth + 1);
        });
        out.push(html`<div class="dt-node close" style="${pad}"><span class="dt-twisty-gap"></span><span class="t-tag">&lt;/${tag}&gt;</span></div>`);
      } else {
        const inner = onlyText ? html`<span class="t-text">${kids[0].textContent!.trim()}</span>` : kids.length ? html`<span class="t-dim">…</span>` : '';
        out.push(html`<div class="dt-node${sel}" role="treeitem" data-path="${path}" style="${pad}">${twisty}<span class="t-tag">&lt;${tag}</span>${attrsHtml(el)}<span class="t-tag">&gt;</span>${inner}<span class="t-tag">&lt;/${tag}&gt;</span></div>`);
      }
    };
    walk(root, '0', 0);
    const scroll = tree.scrollTop;
    tree.innerHTML = html`${out}`.value;
    tree.scrollTop = scroll;
    renderCrumbs();
  };

  const renderCrumbs = () => {
    if (!selected || !nodes.has(selected)) {
      crumbs.textContent = 'Click an element to select it.';
      return;
    }
    const parts: string[] = [];
    let path = selected;
    while (path) {
      const el = nodes.get(path);
      if (el) parts.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''));
      path = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
    }
    crumbs.textContent = parts.join(' › ');
  };

  const show = (el: Element | undefined) => {
    if (!el) {
      highlight.hidden = true;
      return;
    }
    const rect = el.getBoundingClientRect();
    Object.assign(highlight.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    highlight.hidden = false;
  };

  tree.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const toggle = target.closest<HTMLElement>('[data-toggle]');
    if (toggle) {
      const path = toggle.dataset.toggle!;
      if (expanded.has(path)) expanded.delete(path);
      else expanded.add(path);
      render();
      return;
    }
    const node = target.closest<HTMLElement>('[data-path]');
    if (node) {
      selected = node.dataset.path!;
      render();
    }
  });
  tree.addEventListener('mouseover', (event) => show(nodes.get((event.target as HTMLElement).closest<HTMLElement>('[data-path]')?.dataset.path ?? '')));
  tree.addEventListener('mouseleave', () => show(undefined));

  let visible = false;
  let pending = false;
  const observer = new MutationObserver(() => {
    if (!visible || pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      if (visible) render();
    }, 250);
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });

  return {
    show() {
      visible = true;
      render();
    },
    hide() {
      visible = false;
      highlight.hidden = true;
    },
  };
}
