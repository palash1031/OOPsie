// The living low-poly sky behind every screen: a star field that turns slowly
// around a pole (with two constellations in it), planets that drift across at
// parallax speeds, spin, and give way to new ones, and the odd shooting star.
//
// Cheap by design, because it runs behind the code editor:
// - Every movement is a CSS transform animation, so it runs on the compositor.
// - The planets spin on canvases drawn by a worker (sky.worker.ts), a few times a
//   second each, skipped while off screen and paused with the tab. Where a canvas
//   can't be handed to a worker, the page draws them itself on the same schedule.
// - The page's only other work is moving a planet to its next lane while it's off
//   screen, once every few minutes.
// - Every animation is phased to the wall clock, so the sky carries on where it
//   was when you change screens or reload.
// - With reduced motion, everything stands still and each planet is drawn once.
import { raw, reducedMotion, type Raw } from './dom';
import { laneTop, passAt, SLOTS, Spinner } from './planets';
import type { SkyMessage } from './sky.worker';

const TAG = 'oopsie-space';

// ---------- Who draws ----------

let worker: Worker | null | undefined;
function spinWorker(): Worker | null {
  if (worker === undefined) {
    try {
      worker = 'transferControlToOffscreen' in HTMLCanvasElement.prototype
        ? new Worker(new URL('./sky.worker.ts', import.meta.url), { type: 'module' })
        : null;
    } catch {
      worker = null;
    }
  }
  return worker;
}
const send = (message: SkyMessage, transfer: Transferable[] = []) => spinWorker()?.postMessage(message, transfer);

const skies: SpaceElement[] = [];
let ids = 0;
let timer = 0;

/** Tells whoever draws which sky is on top, and keeps the lanes up to date. */
function sync() {
  clearTimeout(timer);
  timer = 0;
  const top = skies[skies.length - 1];
  const hidden = document.hidden;
  const still = reducedMotion();
  if (spinWorker()) send({ type: 'state', active: top ? top.skyId : null, hidden, still });
  if (!top || hidden) return;
  const next = top.tick(still);
  if (Number.isFinite(next)) timer = window.setTimeout(sync, next);
}

class SpaceElement extends HTMLElement {
  readonly skyId = ++ids;
  private lanes: number[] = [];
  /** Draws on the page when there's no worker. */
  private spinner: Spinner | null = null;
  private added = false;

  connectedCallback() {
    // Phase every CSS animation to the time of day (see --sky-t in theme.css).
    this.style.setProperty('--sky-t', (-((Date.now() / 1000) % 86400)).toFixed(3) + 's');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const planets = [...this.querySelectorAll<HTMLElement>('.planet')];
    const canvases = planets.map((el, index) => {
      // A canvas handed to a worker can't be handed over again: start afresh if we're re-attached.
      let canvas = el.querySelector('canvas')!;
      if (this.added) canvas.replaceWith((canvas = document.createElement('canvas')));
      canvas.width = canvas.height = Math.round(SLOTS[index].size * dpr);
      return canvas;
    });
    this.added = true;
    this.lanes = planets.map(() => NaN);
    if (spinWorker()) {
      const offscreen = canvases.map((c) => c.transferControlToOffscreen());
      send({ type: 'add', sky: this.skyId, now: Date.now(), planets: offscreen.map((canvas, index) => ({ canvas, index })) }, offscreen);
    } else {
      this.spinner = new Spinner(canvases.flatMap((c, index) => {
        const ctx = c.getContext('2d');
        return ctx ? [{ ctx, px: c.width, index }] : [];
      }));
    }
    skies.push(this);
    sync();
  }

  disconnectedCallback() {
    const at = skies.indexOf(this);
    if (at >= 0) skies.splice(at, 1);
    if (spinWorker()) send({ type: 'remove', sky: this.skyId });
    this.spinner = null;
    sync();
  }

  /** Moves planets to their lane for this pass (they're off screen when it changes); draws if there's no worker. Returns ms until due again. */
  tick(still: boolean): number {
    const clock = Date.now() / 1000;
    const planets = this.querySelectorAll<HTMLElement>('.planet');
    let wake = Infinity;
    SLOTS.forEach((slot, index) => {
      const el = planets[index];
      if (!el) return;
      const { pass, untilSwap } = passAt(slot, clock);
      const lane = still ? -1 : pass;
      if (lane !== this.lanes[index]) {
        this.lanes[index] = lane;
        el.style.setProperty('--y', still ? slot.y : laneTop(slot, index, pass));
      }
      if (!still) wake = Math.min(wake, untilSwap * 1000 + 20);
    });
    if (this.spinner) wake = Math.min(wake, this.spinner.tick(clock, performance.now(), still));
    return wake;
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, SpaceElement);
document.addEventListener('visibilitychange', sync);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sync);

// ---------- Markup ----------

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** The pole the sky turns around, and where each constellation sits at rest, in vw/vh. */
const POLE = { x: 64, y: 30 };

const CONSTELLATIONS: { name: string; at: [number, number]; w: number; h: number; stars: [number, number, number][]; lines: [number, number][] }[] = [
  {
    // Anas debuggus, the Rubber Duck: facing right, with an eye.
    name: 'duck', at: [15, 47], w: 196, h: 146,
    stars: [[190, 50, 2.2], [152, 30, 1.6], [124, 12, 2.4], [100, 30, 1.6], [86, 78, 1.7], [12, 44, 2.3], [34, 110, 1.6], [100, 138, 2.1], [168, 106, 1.8], [154, 60, 1.5], [133, 30, 1.3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]],
  },
  {
    // The Tag: </>.
    name: 'tag', at: [86, 58], w: 160, h: 100,
    stars: [[52, 16, 1.9], [12, 50, 2.3], [52, 84, 1.7], [98, 10, 2.1], [64, 90, 1.8], [108, 16, 1.7], [148, 50, 2.2], [108, 84, 1.9]],
    lines: [[0, 1], [1, 2], [3, 4], [5, 6], [6, 7]],
  },
];

let cached: string | null = null;

export function spaceHtml(): Raw {
  if (cached) return raw(cached);
  const rnd = seeded(23);
  // Stars fill the disc the sky turns in (it reaches every corner of the screen),
  // so the screen shows roughly a third of them at a time.
  const stars: string[] = ['<span class="star pole" style="left:50%;top:50%"></span>'];
  for (let i = 0; i < 380; ) {
    const x = rnd() * 2 - 1, y = rnd() * 2 - 1;
    if (x * x + y * y > 1) continue;
    i++;
    const r = rnd();
    const size = r > 0.93 ? '3px' : r > 0.6 ? '2px' : '1px';
    const color = r > 0.8 ? '#C9D6F2' : r > 0.45 ? '#6B7896' : '#3A4766';
    const twinkle = rnd() > 0.9;
    const delay = (rnd() * 4).toFixed(2) + 's';
    stars.push(
      '<span class="star' + (twinkle ? ' twinkle' : '') + '" style="left:' + (50 + x * 50).toFixed(2) + '%;top:' + (50 + y * 50).toFixed(2) +
        '%;width:' + size + ';height:' + size + ';background:' + color + (twinkle ? ';animation-delay:' + delay : '') + '"></span>',
    );
  }
  const constellations = CONSTELLATIONS.map((c) => {
    const lines = c.lines
      .map(([a, b]) => '<line x1="' + c.stars[a][0] + '" y1="' + c.stars[a][1] + '" x2="' + c.stars[b][0] + '" y2="' + c.stars[b][1] + '"/>')
      .join('');
    const dots = c.stars.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>').join('');
    return '<svg class="constellation" data-constellation="' + c.name + '" viewBox="0 0 ' + c.w + ' ' + c.h + '" width="' + c.w + '" height="' + c.h +
      '" style="--cx:' + (c.at[0] - POLE.x) + 'vw;--cy:' + (c.at[1] - POLE.y) + 'vh"><g class="c-lines">' + lines + '</g><g class="c-stars">' + dots + '</g></svg>';
  }).join('');
  const planets = SLOTS.map(
    (s) =>
      '<div class="planet" style="--x:' + s.x + ';--y:' + s.y + ';--size:' + s.size + 'px;--dur:' + s.dur + 's;--phase:' + s.phase + 's;--rise:' + s.rise +
      '"><canvas width="' + s.size + '" height="' + s.size + '"></canvas></div>',
  ).join('');
  const shoot = (top: string, left: string, width: number, height: number, dur: string, delay: string, tail: string, head: string) =>
    '<div class="shoot" style="top:' + top + ';left:' + left + ';animation-duration:' + dur + ';animation-delay:' + delay + '">' +
    '<div style="width:' + width + 'px;height:8px;transform:rotate(-28deg);transform-origin:0 50%">' +
    '<svg viewBox="0 0 150 8" width="' + width + '" height="' + height + '"><polygon points="9,4 150,2.8 150,5.2" fill="' + tail +
    '" fill-opacity="0.55"/><polygon points="0,4 6,0.8 12,4 6,7.2" fill="' + head + '"/></svg></div></div>';

  cached =
    '<' + TAG + ' class="space" aria-hidden="true" style="--pole-x:' + POLE.x + 'vw;--pole-y:' + POLE.y + 'vh">' +
    '<div class="sky">' + stars.join('') + constellations + '</div>' +
    planets +
    shoot('6%', '82%', 150, 8, '9s', '1.2s', '#9FE1FF', '#FFFFFF') +
    shoot('30%', '97%', 120, 7, '12s', '5s', '#FFD9A0', '#FFF4DD') +
    shoot('55%', '72%', 100, 6, '15s', '9.5s', '#C3B1FF', '#FFFFFF') +
    '</' + TAG + '>';
  return raw(cached);
}
