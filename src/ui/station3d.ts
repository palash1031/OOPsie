// Station Localhost, drawn as a low-poly 3D model in SVG: flat-shaded faces,
// painter's sort, a slow sway so it reads as 3D, and a health callout per module.
// The broken module glows red, pulses a beacon, and can be clicked to go in.
//
// Drag it (or focus it and use the arrow keys) to turn it: yaw all the way
// round, pitch within limits. Let go mid-drag and it coasts to a stop, then the
// sway carries on from there. A press that moves less than DRAG_PX is a click.
// The callout cards keep to two rows; as the station turns, each module's card
// slides to the slot that keeps the leader lines short and uncrossed.
import { html, raw, reducedMotion, wait, type Raw } from './dom';
import { iconPath, MODULE_ICONS } from './icons';

export type ModuleKey = keyof typeof MODULE_ICONS;
type V3 = [number, number, number];

interface Face {
  pts: V3[];
  n: V3;
  color: string;
  glow: boolean;
  dbl: boolean;
  group: ModuleKey | null;
}

export const MODULES: { key: ModuleKey; name: string }[] = [
  { key: 'life', name: 'Life Support' },
  { key: 'water', name: 'Water Recycling' },
  { key: 'nav', name: 'Propulsion & Nav' },
  { key: 'comms', name: 'Comms' },
  { key: 'power', name: 'Power' },
  { key: 'airlock', name: 'Airlock & Docking' },
  { key: 'crew', name: 'Crew & Medical' },
  { key: 'cargo', name: 'Cargo' },
];

const ANCHORS: Record<ModuleKey, V3> = {
  airlock: [0, 0.6, 5.7], crew: [0, 0.8, 3.45], life: [0, 0.9, -0.3], water: [0, 0.8, -2.3], nav: [0, 0.7, -4.75],
  comms: [2.55, 0.6, 0.6], cargo: [-2.55, 0.6, 0.6], power: [7.45, 2.1, 2.9],
};

const CX = 500, CY = 298, D = 42, F = 44 * D;
const PITCH_DEG = 26;
const PITCH_MIN = 6, PITCH_MAX = 50;
const SWAY_DEG = 7;
const SWAY_PERIOD_MS = 22000;
/** The sway eases back in over this long after you let go. */
const SWAY_RAMP_MS = 2500;
/** Degrees per CSS pixel of drag. */
const YAW_PER_PX = 0.4, PITCH_PER_PX = 0.22;
/** A press that moves further than this is a drag, not a click. */
const DRAG_PX = 5;
/** Momentum decay time constants, ms. */
const COAST_YAW_MS = 420, COAST_PITCH_MS = 240;
const MAX_SPIN = 0.9; // deg/ms
/** Arrow keys: degrees per press. */
const KEY_YAW = 15, KEY_PITCH = 6;

const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (p: V3, q: V3, s: number): V3 => [p[0] + q[0] * s, p[1] + q[1] * s, p[2] + q[2] * s];
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const LIGHT = unit([-0.45, 0.8, 0.5]);

function buildFaces(broken: ModuleKey | null): Face[] {
  const faces: Face[] = [];
  let group: ModuleKey | null = null;
  const face = (pts: V3[], n: V3, color: string, opt?: { glow?: boolean; dbl?: boolean }) =>
    faces.push({ pts, n, color, glow: !!opt?.glow, dbl: !!opt?.dbl, group });
  const frames: Record<'x' | 'z', V3[]> = { x: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], z: [[0, 0, 1], [1, 0, 0], [0, 1, 0]] };
  const cyl = (c: V3, axis: 'x' | 'z', r1: number, r2: number, len: number, sides: number, color: string, opt?: { glow?: boolean; noCaps?: boolean; cap?: string }) => {
    const f = frames[axis];
    const ring = (t: number, r: number) => {
      const out: V3[] = [];
      for (let i = 0; i < sides; i++) {
        const a = ((i + 0.5) / sides) * Math.PI * 2;
        out.push(add(add(add(c, f[0], t), f[1], Math.cos(a) * r), f[2], Math.sin(a) * r));
      }
      return out;
    };
    const A = ring(-len / 2, r1), B = ring(len / 2, r2);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = ((i + 1) / sides) * Math.PI * 2;
      face([A[i], A[j], B[j], B[i]], add(add([0, 0, 0], f[1], Math.cos(a)), f[2], Math.sin(a)), color, opt);
    }
    if (!opt?.noCaps) {
      const cap = opt?.cap || color;
      face(A, [-f[0][0], -f[0][1], -f[0][2]], cap, opt);
      face(B, f[0], cap, opt);
    }
  };
  const box = (c: V3, h: V3, color: string, o: { side?: string; alt?: string; cells?: [number, number] } = {}) => {
    const P = (x: number, y: number, z: number): V3 => [c[0] + x * h[0], c[1] + y * h[1], c[2] + z * h[2]];
    const side = o.side || color;
    face([P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], [1, 0, 0], side);
    face([P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], [-1, 0, 0], side);
    face([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], [0, -1, 0], side);
    face([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [0, 0, 1], side);
    face([P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1)], [0, 0, -1], side);
    const nx = o.cells ? o.cells[0] : 1, nz = o.cells ? o.cells[1] : 1;
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        const x0 = -1 + (2 * i) / nx, x1 = -1 + (2 * (i + 1)) / nx, z0 = -1 + (2 * k) / nz, z1 = -1 + (2 * (k + 1)) / nz;
        face([P(x0, 1, z0), P(x1, 1, z0), P(x1, 1, z1), P(x0, 1, z1)], [0, 1, 0], (i + k) % 2 && o.alt ? o.alt : color);
      }
    }
  };
  const dish = (rimC: V3, dir: V3, r: number, depth: number, sides: number, color: string) => {
    const d = unit(dir);
    const u = unit(cross(d, [0, 0, 1])), v = cross(d, u);
    const apex = add(rimC, d, -depth);
    const rim: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      rim.push(add(add(rimC, u, Math.cos(a) * r), v, Math.sin(a) * r));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const e1: V3 = [rim[i][0] - apex[0], rim[i][1] - apex[1], rim[i][2] - apex[2]];
      const e2: V3 = [rim[j][0] - apex[0], rim[j][1] - apex[1], rim[j][2] - apex[2]];
      face([apex, rim[i], rim[j]], unit(cross(e1, e2)), color, { dbl: true });
    }
  };

  const hull: Record<string, string> = { airlock: '#D3D8E2', crew: '#E6E9F0', life: '#DCE1EA', water: '#E1E5EC', nav: '#CBD1DC', comms: '#E8EBF1', cargo: '#D1D7E1' };
  const hullOf = (g: ModuleKey) => (g === broken ? mix(hull[g], '#FF5A5A', 0.42) : hull[g]);
  const bandOf = (g: ModuleKey) => (g === broken ? '#FF4D5E' : '#3FD98A');
  const spine: { g: ModuleKey; z: number; r: number; len: number; s: number }[] = [
    { g: 'airlock', z: 5.7, r: 0.75, len: 1.7, s: 10 },
    { g: 'crew', z: 3.45, r: 1.0, len: 2.6, s: 12 },
    { g: 'life', z: 0.6, r: 1.25, len: 3.0, s: 12 },
    { g: 'water', z: -2.3, r: 1.0, len: 2.6, s: 12 },
    { g: 'nav', z: -4.75, r: 0.9, len: 2.2, s: 10 },
  ];
  for (const m of spine) {
    group = m.g;
    cyl([0, 0, m.z], 'z', m.r, m.r, m.len, m.s, hullOf(m.g));
    cyl([0, 0, m.z], 'z', m.r * 1.07, m.r * 1.07, 0.3, m.s, bandOf(m.g), { glow: true, noCaps: true });
  }
  group = null;
  cyl([0, 0, 6.8], 'z', 0.45, 0.45, 0.5, 8, '#A3ACBD');
  cyl([0, 0, -6.3], 'z', 0.95, 0.5, 0.9, 10, '#5A6274', { cap: '#2A2F3A' });
  for (const [g, side] of [['comms', 1], ['cargo', -1]] as [ModuleKey, number][]) {
    group = g;
    cyl([side * 2.55, 0, 0.6], 'x', 0.85, 0.85, 2.4, 10, hullOf(g));
    cyl([side * 2.55, 0, 0.6], 'x', 0.91, 0.91, 0.28, 10, bandOf(g), { glow: true, noCaps: true });
  }
  group = 'comms';
  box([3.0, 1.15, 0.6], [0.07, 0.35, 0.07], '#9AA3B5');
  dish([3.2, 1.95, 0.6], [0.35, 1, 0.25], 0.85, 0.32, 10, broken === 'comms' ? mix('#EEF1F6', '#FF5A5A', 0.42) : '#EEF1F6');
  group = null;
  box([0, 1.55, 0.6], [0.2, 0.32, 0.2], '#8B94A7');
  for (let i = -3; i <= 3; i++) box([i * 2, 2.05, 0.6], [0.97, 0.22, 0.22], i % 2 ? '#7A8498' : '#8690A4', { side: '#6A7488' });
  const panel = broken === 'power' ? { top: '#5A2A3A', alt: '#7A3448' } : { top: '#1E478C', alt: '#2A60B2' };
  for (const s of [1, -1]) {
    group = null;
    box([s * 7.45, 2.05, 0.6], [0.09, 0.09, 0.65], '#9AA3B5');
    group = 'power';
    for (const z of [2.9, -1.7]) box([s * 7.45, 2.05, z], [0.95, 0.045, 1.6], panel.top, { alt: panel.alt, side: '#A8B1C2', cells: [2, 4] });
    group = null;
    box([s * 5.0, 2.42, 0.6], [0.7, 0.03, 0.95], '#EEF1F5', { alt: '#DCE1E9', side: '#C3CAD6', cells: [1, 3] });
  }
  return faces;
}

function camera(yawDeg: number, pitchDeg: number) {
  const yaw = (yawDeg * Math.PI) / 180, pitch = (pitchDeg * Math.PI) / 180;
  const cy0 = Math.cos(yaw), sy0 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rot = (p: V3): V3 => {
    const x1 = p[0] * cy0 + p[2] * sy0;
    const z1 = -p[0] * sy0 + p[2] * cy0;
    return [x1, p[1] * cp - z1 * sp, p[1] * sp + z1 * cp];
  };
  const proj = (v: V3): [number, number] => {
    const s = F / (D - v[2]);
    return [CX + v[0] * s, CY - v[1] * s];
  };
  return { rot, proj, at: (p: V3) => proj(rot(p)) };
}

function hullSvg(faces: Face[], cam: ReturnType<typeof camera>, hot: ReadonlySet<ModuleKey>): string {
  const { rot, proj } = cam;
  const shadowTint = [14, 20, 44];
  const drawn: { z: number; svg: string }[] = [];
  for (const f of faces) {
    const vs = f.pts.map(rot);
    let n = rot(f.n);
    const c: V3 = [0, 0, 0];
    for (const v of vs) {
      c[0] += v[0] / vs.length;
      c[1] += v[1] / vs.length;
      c[2] += v[2] / vs.length;
    }
    const toCam: V3 = [-c[0], -c[1], D - c[2]];
    if (n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2] <= 0) {
      if (!f.dbl) continue;
      n = [-n[0], -n[1], -n[2]];
    }
    let fill = f.color;
    if (!f.glow) {
      const d = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      const k = 0.36 + 0.7 * d;
      const t = Math.max(0, 1 - k);
      fill = toHex(hex(f.color).map((v, i) => v * Math.min(k, 1.06) + shadowTint[i] * t));
    }
    const pts = vs.map((v) => {
      const p = proj(v);
      return p[0].toFixed(1) + ',' + p[1].toFixed(1);
    }).join(' ');
    drawn.push({
      z: c[2],
      svg: '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + fill + '" stroke-width="0.8" stroke-linejoin="round"' +
        (f.group && hot.has(f.group) ? ' data-hot="' + f.group + '"' : '') + '/>',
    });
  }
  drawn.sort((a, b) => a.z - b.z);
  return drawn.map((d) => d.svg).join('');
}

// ---------- Callout slots ----------

/** Two rows of four card slots, in viewBox units: where each leader line ends. */
const SLOTS = [0, 1].flatMap((row) =>
  [0, 1, 2, 3].map((i) => ({ sx: 125 + 250 * i, row })),
);
const TOP_EDGE = 72.8, BOTTOM_EDGE = 487.2, ELBOW = 24;
const edgeOf = (row: number) => TOP_EDGE + (BOTTOM_EDGE - TOP_EDGE) * row;
const elbowOf = (row: number) => edgeOf(row) + ELBOW * (1 - 2 * row);
/** Total leader length must drop by this much (viewBox units) before the cards reshuffle. */
const RESHUFFLE = 36;
/** ...and only while it turns slower than this (deg/ms), so a fast spin doesn't send cards flying about. */
const RESHUFFLE_SPEED = 0.08;

/** Min-cost assignment (Hungarian algorithm): result[row] = column. */
function assignment(cost: number[][]): number[] {
  const n = cost.length;
  const u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(n + 1).fill(Infinity), used = new Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const out = new Array<number>(n);
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
  return out;
}

export interface StationOptions {
  /** The failing module, if any. */
  broken: ModuleKey | null;
  /** Short status for the failing module's callout, e.g. "Uplink lost". */
  failure?: string;
  /** A module fixed today: shown green with "Repaired". */
  repaired?: ModuleKey | null;
  /**
   * Called with a module's key when the player clicks any module (its callout or the
   * module itself), to show what it is. Every callout becomes a button. With onEnter
   * also set, the failing module still goes in.
   */
  onInspect?: (key: ModuleKey) => void;
  /** Called when the player clicks the failing module (its callout or the module itself). */
  onEnter?: () => void;
  /** Starting angles, degrees: pass a previous station's view() to keep where the player left it. */
  yaw?: number;
  pitch?: number;
}

export interface Station {
  element: HTMLElement;
  /** Flies the camera into the failing module, for the transition into it. */
  zoomIn(): Promise<void>;
  /** The current angles, to carry over to a station that replaces this one. */
  view(): { yaw: number; pitch: number };
  destroy(): void;
}

type Mode = 'sway' | 'drag' | 'coast' | 'ease' | 'still';

export function createStation(options: StationOptions): Station {
  const broken = options.broken;
  const faces = buildFaces(broken);
  const still = reducedMotion();
  let yaw = options.yaw ?? -32;
  let pitch = clamp(options.pitch ?? PITCH_DEG, PITCH_MIN, PITCH_MAX);

  // ----- Callout layout: each module gets the slot that keeps the leaders short.
  const anchorsAt = (cam: ReturnType<typeof camera>) => MODULES.map((m) => cam.at(ANCHORS[m.key]));
  const costs = (anchors: [number, number][]) =>
    anchors.map((a) => SLOTS.map((s) => Math.hypot(a[0] - s.sx, a[1] - elbowOf(s.row))));
  const total = (cost: number[][], slots: number[]) => slots.reduce((sum, s, i) => sum + cost[i][s], 0);
  let slotOf = assignment(costs(anchorsAt(camera(yaw, pitch))));
  // Where each card is drawn right now (it slides toward its slot).
  const shown = slotOf.map((s) => ({ sx: SLOTS[s].sx, row: SLOTS[s].row }));

  const card = (m: (typeof MODULES)[number], i: number): Raw => {
    const isBroken = m.key === broken;
    const isRepaired = m.key === options.repaired;
    const status = isBroken ? options.failure || 'Fault' : isRepaired ? 'Repaired' : 'Nominal';
    const segments = [0, 1, 2, 3, 4].map((k) => html`<span class="${isBroken && k > 0 ? 'off' : ''}"></span>`);
    const pos = cardStyle(shown[i].sx, shown[i].row);
    const inner = html`
      <span class="callout-head">
        <span class="callout-name">${iconPath(MODULE_ICONS[m.key], 18)}<span>${m.name}</span></span>
        <span class="callout-status">${status}</span>
      </span>
      <span class="segments" aria-hidden="true">${segments}</span>`;
    if (isBroken && options.onEnter) {
      return html`<button type="button" class="callout broken" style="${pos}" data-key="${m.key}" data-enter>
        ${inner}<span class="callout-enter">Click to enter</span></button>`;
    }
    const cls = 'callout' + (isBroken ? ' broken' : '') + (isRepaired ? ' repaired' : '');
    if (options.onInspect) {
      return html`<button type="button" class="${cls}" style="${pos}" data-key="${m.key}" data-inspect aria-haspopup="dialog">${inner}</button>`;
    }
    return html`<div class="${cls}" style="${pos}" data-key="${m.key}">${inner}</div>`;
  };

  const failing = MODULES.find((m) => m.key === broken);
  const label = (failing
    ? 'Station Localhost in orbit. ' + failing.name + ' is failing.'
    : 'Station Localhost in orbit. All 8 modules nominal.') + ' Drag it, or use the arrow keys, to turn it.';

  const element = document.createElement('div');
  element.className = 'station';
  element.innerHTML = html`
    <div class="station-stage">
      <div class="station-bob">
        <svg class="station-svg" viewBox="0 0 1000 560" role="img" aria-label="${label}" tabindex="0">
          <g class="hull"></g>
          <g class="lights"></g>
          ${failing ? raw('<circle class="beacon" r="44" fill="none" stroke="#FF5A5A" stroke-width="3"></circle>') : ''}
          <g class="leaders"></g>
        </svg>
        <div class="callouts">${MODULES.map(card)}</div>
      </div>
    </div>`.value;

  const svg = element.querySelector<SVGSVGElement>('.station-svg')!;
  const hull = element.querySelector('.hull')!;
  const lights = element.querySelector('.lights')!;
  const leaders = element.querySelector('.leaders')!;
  const beacon = element.querySelector('.beacon');
  const stage = element.querySelector<HTMLElement>('.station-stage')!;
  const cards = MODULES.map((m) => element.querySelector<HTMLElement>('.callout[data-key="' + m.key + '"]')!);
  const written = cards.map((c) => c.getAttribute('style') || '');
  const lightPoints: [V3, string, string][] = [[[-8.45, 2.1, 0.6], '#FF5A5A', '0s'], [[8.45, 2.1, 0.6], '#3FD98A', '0.8s'], [[0, 0, 7.1], '#FFFFFF', '0.4s']];
  // The modules a click reacts to: every one with onInspect, otherwise just the failing one.
  const hot = new Set<ModuleKey>(options.onInspect ? MODULES.map((m) => m.key) : options.onEnter && broken ? [broken] : []);

  let drawnAt = { yaw, pitch };
  let speed = 0; // deg/ms, smoothed over ~150 ms so a frame without pointer moves doesn't read as stopped
  /** Draws the station at the current angles; `dt` (ms) moves the cards toward their slots (0 snaps them). */
  const draw = (dt: number) => {
    if (dt > 0) speed += ((Math.abs(yaw - drawnAt.yaw) + Math.abs(pitch - drawnAt.pitch)) / dt - speed) * (1 - Math.exp(-dt / 150));
    else speed = 0;
    drawnAt = { yaw, pitch };
    const cam = camera(yaw, pitch);
    hull.innerHTML = hullSvg(faces, cam, hot);
    lights.innerHTML = lightPoints
      .map(([p, color, delay]) => {
        const q = cam.at(p);
        return '<circle class="blink" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="4.5" fill="' + color + '" style="animation-delay:' + delay + '"/>';
      })
      .join('');
    const anchors = anchorsAt(cam);
    const cost = costs(anchors);
    const best = assignment(cost);
    if (speed < RESHUFFLE_SPEED && total(cost, slotOf) - total(cost, best) > RESHUFFLE) slotOf = best;
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt / 130);
    let lines = '';
    MODULES.forEach((m, i) => {
      const target = SLOTS[slotOf[i]];
      const s = shown[i];
      s.sx += (target.sx - s.sx) * k;
      s.row += (target.row - s.row) * k;
      if (Math.abs(target.sx - s.sx) < 0.3 && Math.abs(target.row - s.row) < 0.002) {
        s.sx = target.sx;
        s.row = target.row;
      }
      const style = cardStyle(s.sx, s.row);
      if (style !== written[i]) {
        cards[i].setAttribute('style', style);
        written[i] = style;
      }
      const a = anchors[i];
      const edge = edgeOf(s.row), elbow = elbowOf(s.row);
      const isBroken = m.key === broken;
      const color = isBroken ? '#FF5A5A' : m.key === options.repaired ? '#3FD98A' : '#5C7AA8';
      lines += '<polyline points="' + a[0].toFixed(1) + ',' + a[1].toFixed(1) + ' ' + s.sx.toFixed(1) + ',' + elbow.toFixed(1) + ' ' + s.sx.toFixed(1) + ',' + edge.toFixed(1) +
        '" fill="none" stroke="' + color + '" stroke-width="1.6"' + (isBroken ? '' : ' stroke-dasharray="4 4"') + '/>' +
        '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="5" fill="' + color + '" stroke="#070A12" stroke-width="2"/>';
    });
    leaders.innerHTML = lines;
    if (beacon && broken) {
      const b = cam.at(ANCHORS[broken]);
      beacon.setAttribute('cx', b[0].toFixed(1));
      beacon.setAttribute('cy', b[1].toFixed(1));
    }
  };
  draw(0);

  // ----- Motion: sway at rest, follow the pointer, coast, ease to arrow-key targets.
  let mode: Mode = still ? 'still' : 'sway';
  let vYaw = 0, vPitch = 0;
  const target = { yaw, pitch };
  const sway = { anchor: yaw, start: performance.now(), dir: 1, ramp: options.yaw === undefined ? 0 : SWAY_RAMP_MS };
  const resumeSway = (t: number, dir: number) => {
    mode = 'sway';
    sway.anchor = yaw;
    sway.start = t;
    sway.dir = dir < 0 ? -1 : 1;
    sway.ramp = SWAY_RAMP_MS;
  };

  const step = (t: number, dt: number) => {
    if (mode === 'sway') {
      const e = t - sway.start;
      const r = sway.ramp ? Math.min(1, e / sway.ramp) : 1;
      const amp = SWAY_DEG * r * r * (3 - 2 * r);
      yaw = sway.anchor + sway.dir * amp * Math.sin((e / SWAY_PERIOD_MS) * Math.PI * 2);
    } else if (mode === 'coast') {
      yaw += vYaw * dt;
      pitch += vPitch * dt;
      if (pitch <= PITCH_MIN || pitch >= PITCH_MAX) vPitch = 0;
      pitch = clamp(pitch, PITCH_MIN, PITCH_MAX);
      vYaw *= Math.exp(-dt / COAST_YAW_MS);
      vPitch *= Math.exp(-dt / COAST_PITCH_MS);
      if (Math.abs(vYaw) < 0.0004 && Math.abs(vPitch) < 0.0004) resumeSway(t, vYaw);
    } else if (mode === 'ease') {
      const k = 1 - Math.exp(-dt / 120);
      yaw += (target.yaw - yaw) * k;
      pitch += (target.pitch - pitch) * k;
      if (Math.abs(target.yaw - yaw) < 0.05 && Math.abs(target.pitch - pitch) < 0.05) {
        yaw = target.yaw;
        pitch = target.pitch;
        resumeSway(t, 1);
      }
    }
  };

  let frame = 0;
  let last = performance.now();
  const loop = (t: number) => {
    frame = requestAnimationFrame(loop);
    if (document.hidden) {
      last = t;
      return;
    }
    if (mode === 'sway' && t - last < 40) return; // ~25 fps is plenty for the slow sway
    const dt = Math.min(64, t - last);
    last = t;
    step(t, dt);
    draw(dt);
  };
  // With reduced motion nothing moves on its own: draw only when the player turns it.
  let pending = 0;
  const redraw = () => {
    if (still && !pending) pending = requestAnimationFrame(() => {
      pending = 0;
      draw(0);
    });
  };
  if (!still) frame = requestAnimationFrame(loop);

  // ----- Pointer: drag to turn; a press that doesn't move is a click.
  let zooming = false;
  let gesture: { id: number; x0: number; y0: number; x: number; y: number; hot: boolean; dragging: boolean; samples: [number, number, number][] } | null = null;
  let swallowClick = false;
  /** The module whose face is under the pointer, if a click on it does something. */
  const hotKey = (target: EventTarget | null) =>
    target instanceof Element ? ((target.closest('[data-hot]')?.getAttribute('data-hot') as ModuleKey | undefined) ?? null) : null;
  const isHot = (target: EventTarget | null) => !!hotKey(target);
  /** A click on a module, its face or its callout: the failing one goes in (onEnter), any other shows its info. */
  const clickModule = (key: ModuleKey) => {
    if (zooming) return;
    if (key === broken && options.onEnter) options.onEnter();
    else options.onInspect?.(key);
  };

  element.addEventListener('pointerdown', (event) => {
    if (zooming || event.button !== 0 || !event.isPrimary) return;
    swallowClick = false;
    gesture = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, hot: isHot(event.target), dragging: false, samples: [] };
  });
  element.addEventListener('pointermove', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (!gesture.dragging) {
      if (Math.hypot(event.clientX - gesture.x0, event.clientY - gesture.y0) < DRAG_PX) return;
      gesture.dragging = true;
      element.setPointerCapture(event.pointerId);
      element.classList.add('dragging');
      if (mode !== 'still') mode = 'drag';
    }
    yaw += (event.clientX - gesture.x) * YAW_PER_PX;
    pitch = clamp(pitch + (event.clientY - gesture.y) * PITCH_PER_PX, PITCH_MIN, PITCH_MAX);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    const t = event.timeStamp;
    gesture.samples.push([t, yaw, pitch]);
    while (gesture.samples.length > 2 && t - gesture.samples[0][0] > 90) gesture.samples.shift();
    redraw();
  });
  const release = (event: PointerEvent, cancelled: boolean) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const g = gesture;
    gesture = null;
    if (!g.dragging) {
      // A click on a module itself (the callout buttons have their own click handler).
      const key = hotKey(event.target);
      if (!cancelled && g.hot && key) clickModule(key);
      return;
    }
    element.classList.remove('dragging');
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    swallowClick = true; // the click that follows a drag doesn't count, wherever it lands
    setTimeout(() => (swallowClick = false), 0);
    if (still) return;
    // Fling: the speed over the last ~90 ms, unless the pointer had stopped.
    const s = g.samples;
    const first = s[0], end = s[s.length - 1];
    if (first && end && end[0] > first[0] && event.timeStamp - end[0] < 60) {
      vYaw = clamp((end[1] - first[1]) / (end[0] - first[0]), -MAX_SPIN, MAX_SPIN);
      vPitch = clamp((end[2] - first[2]) / (end[0] - first[0]), -MAX_SPIN / 3, MAX_SPIN / 3);
    } else {
      vYaw = 0;
      vPitch = 0;
    }
    mode = 'coast';
  };
  element.addEventListener('pointerup', (event) => release(event, false));
  element.addEventListener('pointercancel', (event) => release(event, true));
  element.addEventListener(
    'click',
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true,
  );
  // The callout buttons. A click that ends a drag never gets here (it's swallowed above).
  element.querySelector('.callouts')!.addEventListener('click', (event) => {
    const card = (event.target as Element).closest<HTMLElement>('button.callout');
    if (card) clickModule(card.dataset.key as ModuleKey);
  });

  // ----- Keyboard: arrows turn it while it has focus.
  svg.addEventListener('keydown', (event) => {
    const turn: Record<string, [number, number]> = { ArrowLeft: [-KEY_YAW, 0], ArrowRight: [KEY_YAW, 0], ArrowUp: [0, -KEY_PITCH], ArrowDown: [0, KEY_PITCH] };
    const by = turn[event.key];
    if (!by || zooming) return;
    event.preventDefault();
    if (still) {
      yaw += by[0];
      pitch = clamp(pitch + by[1], PITCH_MIN, PITCH_MAX);
      redraw();
      return;
    }
    if (mode !== 'ease') {
      target.yaw = yaw;
      target.pitch = pitch;
    }
    target.yaw += by[0];
    target.pitch = clamp(target.pitch + by[1], PITCH_MIN, PITCH_MAX);
    mode = 'ease';
  });

  return {
    element,
    async zoomIn() {
      zooming = true;
      if (broken) {
        const b = camera(yaw, pitch).at(ANCHORS[broken]);
        stage.style.transformOrigin = (b[0] / 10).toFixed(1) + '% ' + ((b[1] / 560) * 100).toFixed(1) + '%';
      }
      stage.classList.add('zooming');
      await wait(reducedMotion() ? 0 : 650);
    },
    view: () => ({ yaw, pitch }),
    destroy() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(pending);
      gesture = null;
    },
  };
}

/** A card's position: x in viewBox units (0..1000), row from 0 (above the station) to 1 (below), sliding in between. */
function cardStyle(sx: number, row: number): string {
  const edge = edgeOf(row);
  return 'left:' + (sx / 10).toFixed(2) + '%;top:' + ((edge / 560) * 100).toFixed(2) + '%;transform:translate(-50%,' + (-100 * (1 - row)).toFixed(1) + '%)';
}
