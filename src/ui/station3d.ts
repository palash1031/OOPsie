// Station Localhost, drawn as a low-poly 3D model in SVG: flat-shaded faces,
// painter's sort, a slow sway so it reads as 3D, and a health callout per module.
// The broken module glows red, pulses a beacon, and can be clicked to go in.
//
// It turns freely, like a trackball: its orientation is a quaternion, so any
// pose is reachable, upside down and rolled included. Drag to turn it about the
// screen axis across the drag; twist round its edge to roll it. Let go mid-drag
// and it coasts to a stop, then the sway carries on from there. The arrow keys
// turn it, Q and E roll it, and Home or a double-click eases it back to rest.
// A press that moves less than DRAG_PX is a click. The light rides with the
// camera, so whichever side faces you is lit, and the station shrinks to fit
// when a turn makes it taller or wider than the space between the cards.
// The callout cards keep to two rows; as the station turns, each module's card
// slides to the slot that keeps the leader lines short and uncrossed.
//
// Focus (module info, after a shipped shift): focus(key) turns, zooms and pans
// the camera so that module sits whole on FOCUS_SPOT, left of the read, while the
// other cards and leaders dim and the cards hold their slots. Each module has its
// own tuned view (FOCUS_VIEWS). unfocus() eases back to where the player had it.
// Grabbing the station mid-focus (a drag, the keys, Home, a double-click) lets the
// focus go where it is and hands the player control (onRelease).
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
/** At rest it's turned 32° and tipped 26° toward you. */
const REST_YAW = -32, REST_PITCH = 26;
const SWAY_DEG = 7;
const SWAY_PERIOD_MS = 22000;
/** The sway eases back in over this long after you let go. */
const SWAY_RAMP_MS = 2500;
/** Degrees of turn per CSS pixel of drag. */
const TURN_PER_PX = 0.4;
/** Twisting: a drag this far from the centre (viewBox units) starts to roll it, and from ROLL_TO it's all roll. */
const ROLL_FROM = 170, ROLL_TO = 290;
/** A press that moves further than this is a drag, not a click. */
export const DRAG_PX = 5;
/** Momentum decay time constant, ms. */
const COAST_MS = 400;
const MAX_SPIN = 0.9; // deg/ms
/** Keys: degrees per press. */
const KEY_TURN = 15;
/** Easing time constants, ms: to where the keys sent it, and back to rest. */
const EASE_KEY_MS = 120, EASE_HOME_MS = 200;
/** It shrinks to stay inside this box (viewBox units), clear of the cards, however it's turned... */
const FIT = { left: 12, right: 988, top: 80, bottom: 480 };
/** ...at once, so it never runs into them, and grows back over about this long (ms), so a spin doesn't pump it. */
const GROW_MS = 280;
const RAD = Math.PI / 180;

/** Focus: the module in focus is centred here (viewBox units), in the band between the card rows, left of the read. */
const FOCUS_SPOT: readonly [number, number] = [245, 290];
/** The read's left edge (viewBox units). theme.css pins .module-info at left 43% of the frame; the tether runs to it. */
const READ_LEFT = 430;
/**
 * How each module is shown in focus: turned by yaw, then tipped toward you by pitch (degrees, as at rest, which
 * is -32 and 26), at this zoom. Tuned so the whole module sits left of the read and between the card rows, with
 * nothing in front of it, and the rest of the station stays clear of the panel above, the caption below, and
 * the window's edge at 1440×900 (the narrowest margin beside the frame). It's all in viewBox units, so the fit
 * holds at any window size (tests/unit/focus.test.ts checks it). Power is all four arrays, at both ends of the
 * truss, so it's seen end-on along the truss and drawn smaller.
 */
const FOCUS_VIEWS: Record<ModuleKey, { yaw: number; pitch: number; zoom: number }> = {
  life: { yaw: 3, pitch: 27, zoom: 1.15 },
  water: { yaw: -99, pitch: 27, zoom: 1.15 },
  nav: { yaw: 92, pitch: 27, zoom: 1.3 },
  comms: { yaw: -54, pitch: 33, zoom: 1.15 },
  power: { yaw: -90, pitch: 34, zoom: 0.75 },
  airlock: { yaw: -72, pitch: 27, zoom: 1.3 },
  crew: { yaw: -78, pitch: 27, zoom: 1.3 },
  cargo: { yaw: 33, pitch: 24, zoom: 1.3 },
};
/** Turning into focus and back out, ms (eased in and out). */
const FOCUS_MS = 700, UNFOCUS_MS = 600;
/** In focus, how far the rest of the station fades toward the sky, so the module in focus stands out. */
const FOCUS_FADE = 0.32;
/** Time constant (ms) for zoom, pan and dimming to settle back once the player takes over mid-focus. */
const RELEASE_MS = 150;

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
/** In view space: it rides with the camera, so the side facing you is always lit. */
const LIGHT = unit([-0.45, 0.8, 0.5]);

// ---------- Orientation ----------

/** A unit quaternion [w, x, y, z]: the turn that takes the station's own axes to the view's (x right, y up, z toward you). */
export type Quat = [number, number, number, number];

const qmul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const qnorm = (q: Quat): Quat => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
/** The turn by |v| radians about the axis v. */
const qexp = (v: V3): Quat => {
  const a = Math.hypot(v[0], v[1], v[2]);
  const s = a < 1e-9 ? 0.5 : Math.sin(a / 2) / a;
  return qnorm([Math.cos(a / 2), v[0] * s, v[1] * s, v[2] * s]);
};
/** The turn q as axis × angle (radians), the short way round. */
const qlog = (q: Quat): V3 => {
  const sign = q[0] < 0 ? -1 : 1; // q and -q are the same turn
  const s = Math.hypot(q[1], q[2], q[3]);
  const k = s < 1e-9 ? 2 * sign : (2 * Math.atan2(s, Math.abs(q[0])) * sign) / s;
  return [q[1] * k, q[2] * k, q[3] * k];
};
/** Applies the view-space turn v (axis × angle) to q. */
const turn = (q: Quat, v: V3): Quat => qnorm(qmul(qexp(v), q));
/** The view-space turn that takes a to b. */
const between = (a: Quat, b: Quat): V3 => qlog(qmul(b, [a[0], -a[1], -a[2], -a[3]]));
const length = (v: V3) => Math.hypot(v[0], v[1], v[2]);
const scale = (v: V3, s: number): V3 => [v[0] * s, v[1] * s, v[2] * s];
/** An orientation from yaw-then-pitch angles (degrees): turned about its up axis, then tipped toward you. */
const fromAngles = (yaw: number, pitch: number): Quat => qmul(qexp([pitch * RAD, 0, 0]), qexp([0, yaw * RAD, 0]));
const REST = fromAngles(REST_YAW, REST_PITCH);
const smoothstep = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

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

/** The view of the station turned to q, drawn `zoom` times its full size (see fitZoom) and moved by `pan` (viewBox units). */
function camera(q: Quat, zoom = 1, pan: readonly [number, number] = [0, 0]) {
  const [w, x, y, z] = q;
  const m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - w * z), m02 = 2 * (x * z + w * y);
  const m10 = 2 * (x * y + w * z), m11 = 1 - 2 * (x * x + z * z), m12 = 2 * (y * z - w * x);
  const m20 = 2 * (x * z - w * y), m21 = 2 * (y * z + w * x), m22 = 1 - 2 * (x * x + y * y);
  const rot = (p: V3): V3 => [
    m00 * p[0] + m01 * p[1] + m02 * p[2],
    m10 * p[0] + m11 * p[1] + m12 * p[2],
    m20 * p[0] + m21 * p[1] + m22 * p[2],
  ];
  const proj = (v: V3): [number, number] => {
    const s = (F / (D - v[2])) * zoom;
    return [CX + v[0] * s + pan[0], CY - v[1] * s + pan[1]];
  };
  /** The station's own up axis, in view space. */
  const up: V3 = [m01, m11, m21];
  return { rot, proj, at: (p: V3) => proj(rot(p)), up };
}

/** The points that stick out furthest in some direction: enough to tell how far the station reaches on screen. */
function outline(faces: Face[]): V3[] {
  const all = faces.flatMap((f) => f.pts);
  const keep = new Set<V3>();
  const n = 240;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - dy * dy), a = i * 2.399963;
    const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    let best = all[0], far = -Infinity;
    for (const p of all) {
      const d = p[0] * dx + p[1] * dy + p[2] * dz;
      if (d > far) {
        far = d;
        best = p;
      }
    }
    keep.add(best);
  }
  return [...keep];
}

/** How much to shrink the station, turned to q, so it stays inside FIT: 1 when it already fits. */
function fitZoom(q: Quat, pts: V3[]): number {
  const { at } = camera(q);
  let zoom = 1;
  for (const p of pts) {
    const [x, y] = at(p);
    if (x < CX) zoom = Math.min(zoom, (CX - FIT.left) / (CX - x));
    else if (x > CX) zoom = Math.min(zoom, (FIT.right - CX) / (x - CX));
    if (y < CY) zoom = Math.min(zoom, (CY - FIT.top) / (CY - y));
    else if (y > CY) zoom = Math.min(zoom, (FIT.bottom - CY) / (y - CY));
  }
  return zoom;
}

/** The faces that face the camera, lit and projected, back to front (painter's order). */
function project(faces: Face[], cam: ReturnType<typeof camera>): { face: Face; pts: [number, number][]; fill: string }[] {
  const { rot, proj } = cam;
  const shadowTint = [14, 20, 44];
  const drawn: { z: number; face: Face; pts: [number, number][]; fill: string }[] = [];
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
    drawn.push({ z: c[2], face: f, pts: vs.map(proj), fill });
  }
  return drawn.sort((a, b) => a.z - b.z);
}

/** The hull as SVG. In focus, everything but the module in focus fades toward the sky by up to FOCUS_FADE, as `dim` rises. */
function hullSvg(faces: Face[], cam: ReturnType<typeof camera>, hot: ReadonlySet<ModuleKey>, focus: ModuleKey | null = null, dim = 0): string {
  return project(faces, cam)
    .map(({ face, pts, fill }) => {
      const color = focus && dim > 0.001 && face.group !== focus ? mix(fill, '#070A12', FOCUS_FADE * dim) : fill;
      return '<polygon points="' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + color + '" stroke="' + color +
        '" stroke-width="0.8" stroke-linejoin="round"' + (face.group && hot.has(face.group) ? ' data-hot="' + face.group + '"' : '') + '/>';
    })
    .join('');
}

// ---------- Focus ----------

/** The station's shape, for working out focus views (colours don't matter there). */
let shape: Face[] | null = null;

/** Where focus on `key` puts the camera: turned and zoomed as FOCUS_VIEWS says, panned so the module's middle is on FOCUS_SPOT. */
export function focusView(key: ModuleKey): { q: Quat; zoom: number; pan: [number, number] } {
  const v = FOCUS_VIEWS[key];
  const q = fromAngles(v.yaw, v.pitch);
  const { at } = camera(q, v.zoom);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of (shape ??= buildFaces(null))) {
    if (f.group !== key) continue;
    for (const p of f.pts) {
      const [x, y] = at(p);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return { q, zoom: v.zoom, pan: [FOCUS_SPOT[0] - (x0 + x1) / 2, FOCUS_SPOT[1] - (y0 + y1) / 2] };
}

/**
 * For tests: the station as focus on `key` draws it, back to front. Each face has its module, its outward
 * normal in the station's own axes, and its corners in viewBox units; `anchor` is where the module's leader starts.
 */
export function focusDrawing(key: ModuleKey) {
  const v = focusView(key);
  const cam = camera(v.q, v.zoom, v.pan);
  const faces = project((shape ??= buildFaces(null)), cam).map(({ face, pts }) => ({ group: face.group, n: face.n, pts }));
  return { faces, anchor: cam.at(ANCHORS[key]), spot: FOCUS_SPOT, readLeft: READ_LEFT };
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
  /** Called when the player takes the station back mid-focus (a drag, the keys, Home or a double-click): the focus has let go. */
  onRelease?: () => void;
  /** Starting orientation: pass a previous station's view() to keep where the player left it. */
  orientation?: Quat;
  /** Or starting angles, degrees: turned by yaw, then tipped toward you by pitch. Ignored when orientation is given. */
  yaw?: number;
  pitch?: number;
}

export interface Station {
  element: HTMLElement;
  /** Flies the camera into the failing module, for the transition into it. */
  zoomIn(): Promise<void>;
  /** Turns, zooms and pans so `key` sits on the focus spot, and dims the other cards (see focusView). From one focus to another it turns straight across. */
  focus(key: ModuleKey): void;
  /** Eases back to where the player had it before the focus. */
  unfocus(): void;
  /** The player's orientation (not a focus view), to carry over to a station that replaces this one. */
  view(): { orientation: Quat };
  destroy(): void;
}

type Mode = 'sway' | 'drag' | 'coast' | 'ease' | 'focus' | 'still';
/** A camera: orientation, zoom, pan (viewBox units), and how far the other modules are dimmed (0 to 1). */
interface Shot {
  q: Quat;
  zoom: number;
  pan: [number, number];
  dim: number;
}

/** Worked out once: every station has the same shape (only the colours change). */
let outlinePts: V3[] | null = null;

export function createStation(options: StationOptions): Station {
  const broken = options.broken;
  const faces = buildFaces(broken);
  const still = reducedMotion();
  const carried = options.orientation !== undefined || options.yaw !== undefined || options.pitch !== undefined;
  let q: Quat = options.orientation
    ? qnorm(options.orientation)
    : carried ? fromAngles(options.yaw ?? REST_YAW, options.pitch ?? REST_PITCH) : REST;
  const pts = (outlinePts ??= outline(faces));
  let zoom = fitZoom(q, pts);
  // The lens frames the station: 'fit' shrinks it to fit between the card rows (as normal); 'focus' is a focus
  // view, set by a tween into or out of it, or held there; 'release' settles back to fit after the player takes
  // over mid-focus. Zoom, pan and dim are what it frames with right now.
  let lens: 'fit' | 'focus' | 'release' = 'fit';
  let pan: [number, number] = [0, 0];
  let dim = 0;
  let focusKey: ModuleKey | null = null;
  /** The module that was in focus, kept bright while the rest of the station brightens back. */
  let fading: ModuleKey | null = null;
  /** Where the player had it before the focus, to go back to. */
  let home: Quat | null = null;
  let tween: { from: Shot; to: Shot; start: number; ms: number; then?: (t: number) => void } | null = null;

  // ----- Callout layout: each module gets the slot that keeps the leaders short.
  const anchorsAt = (cam: ReturnType<typeof camera>) => MODULES.map((m) => cam.at(ANCHORS[m.key]));
  const costs = (anchors: [number, number][]) =>
    anchors.map((a) => SLOTS.map((s) => Math.hypot(a[0] - s.sx, a[1] - elbowOf(s.row))));
  const total = (cost: number[][], slots: number[]) => slots.reduce((sum, s, i) => sum + cost[i][s], 0);
  let slotOf = assignment(costs(anchorsAt(camera(q, zoom))));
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
    : 'Station Localhost in orbit. All 8 modules nominal.') + ' Drag it, or use the arrow keys, to turn it; Q and E roll it; Home or a double-click sets it straight.';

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
          <circle class="focus-ring" r="14" fill="none" stroke="#6FD3FF" stroke-width="2.5" style="display:none"></circle>
        </svg>
        <div class="callouts">${MODULES.map(card)}</div>
      </div>
    </div>`.value;

  const svg = element.querySelector<SVGSVGElement>('.station-svg')!;
  const hull = element.querySelector('.hull')!;
  const lights = element.querySelector('.lights')!;
  const leaders = element.querySelector('.leaders')!;
  const beacon = element.querySelector('.beacon');
  const ring = element.querySelector<SVGCircleElement>('.focus-ring')!;
  const stage = element.querySelector<HTMLElement>('.station-stage')!;
  const cards = MODULES.map((m) => element.querySelector<HTMLElement>('.callout[data-key="' + m.key + '"]')!);
  const written = cards.map((c) => c.getAttribute('style') || '');
  const lightPoints: [V3, string, string][] = [[[-8.45, 2.1, 0.6], '#FF5A5A', '0s'], [[8.45, 2.1, 0.6], '#3FD98A', '0.8s'], [[0, 0, 7.1], '#FFFFFF', '0.4s']];
  // The modules a click reacts to: every one with onInspect, otherwise just the failing one.
  const hot = new Set<ModuleKey>(options.onInspect ? MODULES.map((m) => m.key) : options.onEnter && broken ? [broken] : []);

  let drawnAt = q;
  let speed = 0; // deg/ms, smoothed over ~150 ms so a frame without pointer moves doesn't read as stopped
  /** Draws the station at the current orientation; `dt` (ms) moves the cards toward their slots (0 snaps them). */
  const draw = (dt: number) => {
    if (dt > 0) speed += (length(between(drawnAt, q)) / RAD / dt - speed) * (1 - Math.exp(-dt / 150));
    else speed = 0;
    drawnAt = q;
    const fit = fitZoom(q, pts);
    if (lens === 'fit') zoom = dt > 0 && fit > zoom ? zoom + (fit - zoom) * (1 - Math.exp(-dt / GROW_MS)) : fit;
    else if (lens === 'release') {
      const k = dt > 0 ? 1 - Math.exp(-dt / RELEASE_MS) : 1;
      zoom += (fit - zoom) * k;
      pan = [pan[0] * (1 - k), pan[1] * (1 - k)];
      dim *= 1 - k;
      if (Math.abs(zoom - fit) < 0.002 && Math.hypot(pan[0], pan[1]) < 0.5 && dim < 0.01) {
        lens = 'fit';
        zoom = fit;
        pan = [0, 0];
        dim = 0;
        fading = null;
      }
    }
    const cam = camera(q, zoom, pan);
    hull.innerHTML = hullSvg(faces, cam, hot, focusKey ?? fading, dim);
    lights.innerHTML = lightPoints
      .map(([p, color, delay]) => {
        const q = cam.at(p);
        return '<circle class="blink" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="4.5" fill="' + color + '" style="animation-delay:' + delay + '"/>';
      })
      .join('');
    const anchors = anchorsAt(cam);
    // The cards hold their slots in and out of a focus, so they don't shuffle about while the player reads.
    if (lens !== 'focus') {
      const cost = costs(anchors);
      const best = assignment(cost);
      if (speed < RESHUFFLE_SPEED && total(cost, slotOf) - total(cost, best) > RESHUFFLE) slotOf = best;
    }
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt / 130);
    let lines = '';
    let focused = '';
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
      const inFocus = m.key === focusKey;
      const color = inFocus ? '#6FD3FF' : isBroken ? '#FF5A5A' : m.key === options.repaired ? '#3FD98A' : '#5C7AA8';
      // In focus, the module's leader drops straight to its card's row and runs along it, under the read.
      const route: [number, number][] = inFocus ? [a, [a[0], elbow], [s.sx, elbow], [s.sx, edge]] : [a, [s.sx, elbow], [s.sx, edge]];
      const line = '<polyline points="' + route.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="none" stroke="' + color +
        '" stroke-width="' + (inFocus ? 2 : 1.6) + '"' + (isBroken || inFocus ? '' : ' stroke-dasharray="4 4"') + '/>' +
        '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="5" fill="' + color + '" stroke="#070A12" stroke-width="2"/>';
      if (inFocus) focused = line;
      else lines += dim > 0.001 ? '<g opacity="' + (1 - 0.85 * dim).toFixed(2) + '">' + line + '</g>' : line;
    });
    // The module in focus: drawn last, ringed, and tethered to the read once it's nearly there.
    if (focusKey) {
      const a = cam.at(ANCHORS[focusKey]);
      ring.setAttribute('cx', a[0].toFixed(1));
      ring.setAttribute('cy', a[1].toFixed(1));
      ring.style.display = '';
      const show = Math.min(1, (dim - 0.6) / 0.4);
      if (show > 0 && a[0] + 16 < READ_LEFT - 8) {
        focused += '<g class="tether" opacity="' + show.toFixed(2) + '"><polyline points="' + (a[0] + 16).toFixed(1) + ',' + a[1].toFixed(1) + ' ' + (READ_LEFT - 4) + ',' +
          a[1].toFixed(1) + '" fill="none" stroke="#6FD3FF" stroke-width="2"/><rect x="' + (READ_LEFT - 8) + '" y="' + (a[1] - 4).toFixed(1) + '" width="8" height="8" fill="#6FD3FF"/></g>';
      }
    } else ring.style.display = 'none';
    leaders.innerHTML = lines + focused;
    if (beacon && broken) {
      const b = cam.at(ANCHORS[broken]);
      beacon.setAttribute('cx', b[0].toFixed(1));
      beacon.setAttribute('cy', b[1].toFixed(1));
    }
  };
  draw(0);

  // ----- Motion: sway at rest, follow the pointer, coast, ease to where the keys (or Home) sent it.
  let mode: Mode = still ? 'still' : 'sway';
  let spin: V3 = [0, 0, 0]; // angular velocity while coasting, view space, rad/ms
  let target = q;
  let easeMs = EASE_KEY_MS;
  // The sway turns it a few degrees either way about its own up axis, around where it was left.
  const sway = { anchor: q, start: performance.now(), dir: 1, ramp: carried ? SWAY_RAMP_MS : 0 };
  const resumeSway = (t: number, dir: number) => {
    mode = 'sway';
    sway.anchor = q;
    sway.start = t;
    sway.dir = dir < 0 ? -1 : 1;
    sway.ramp = SWAY_RAMP_MS;
  };

  const step = (t: number, dt: number) => {
    if (mode === 'sway') {
      const e = t - sway.start;
      const r = sway.ramp ? Math.min(1, e / sway.ramp) : 1;
      const amp = SWAY_DEG * r * r * (3 - 2 * r);
      q = qmul(sway.anchor, qexp([0, sway.dir * amp * RAD * Math.sin((e / SWAY_PERIOD_MS) * Math.PI * 2), 0]));
    } else if (mode === 'coast') {
      q = turn(q, scale(spin, dt));
      spin = scale(spin, Math.exp(-dt / COAST_MS));
      if (length(spin) < 0.0004 * RAD) {
        // Sway on in the direction it was spinning about its own up axis.
        const up = camera(q).up;
        resumeSway(t, spin[0] * up[0] + spin[1] * up[1] + spin[2] * up[2]);
      }
    } else if (mode === 'ease') {
      const left = between(q, target);
      if (length(left) < 0.05 * RAD) {
        q = target;
        resumeSway(t, 1);
      } else q = turn(q, scale(left, 1 - Math.exp(-dt / easeMs)));
    } else if (mode === 'focus' && tween) {
      // Into a focus view or back out of it: turned the short way round, eased in and out.
      const { from, to } = tween;
      const k = Math.max(0, Math.min(1, (t - tween.start) / tween.ms));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
      q = k < 1 ? turn(from.q, scale(between(from.q, to.q), e)) : to.q;
      zoom = from.zoom + (to.zoom - from.zoom) * e;
      pan = [from.pan[0] + (to.pan[0] - from.pan[0]) * e, from.pan[1] + (to.pan[1] - from.pan[1]) * e];
      dim = from.dim + (to.dim - from.dim) * e;
      if (k >= 1) {
        const then = tween.then;
        tween = null;
        then?.(t);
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
    if (mode === 'focus' && !tween) {
      last = t; // held in focus: nothing moves until the player does something
      return;
    }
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

  // ----- Focus: turn a module onto the focus spot, and back.
  let zooming = false;
  const markFocus = () => {
    element.classList.toggle('focusing', !!focusKey);
    if (focusKey) element.dataset.focus = focusKey;
    else delete element.dataset.focus;
    MODULES.forEach((m, i) => cards[i].classList.toggle('in-focus', m.key === focusKey));
  };
  const shot = (): Shot => ({ q, zoom, pan, dim });
  /** Cuts straight to a shot (reduced motion), or eases there. */
  const moveTo = (to: Shot, ms: number, then?: (t: number) => void) => {
    if (still) {
      ({ q, zoom, pan, dim } = to);
      tween = null;
      then?.(performance.now());
      redraw();
      return;
    }
    tween = { from: shot(), to, start: performance.now(), ms, then };
    mode = 'focus';
  };
  const focus = (key: ModuleKey) => {
    if (zooming || key === focusKey) return;
    home ??= q; // from one focus to another, closing still goes back to where the player had it
    focusKey = key;
    fading = null;
    lens = 'focus';
    markFocus();
    moveTo({ ...focusView(key), dim: 1 }, FOCUS_MS);
  };
  const unfocus = () => {
    if (!focusKey) return;
    fading = focusKey;
    focusKey = null;
    markFocus();
    const back = home ?? q;
    moveTo({ q: back, zoom: fitZoom(back, pts), pan: [0, 0], dim: 0 }, UNFOCUS_MS, (t) => {
      home = null;
      fading = null;
      lens = 'fit';
      if (!still) resumeSway(t, 1);
    });
  };
  /** The player grabbed the station in or on its way out of a focus: let go where it is and hand them control. */
  const letGo = () => {
    if (lens !== 'focus') return;
    const had = focusKey;
    tween = null;
    fading = focusKey ?? fading;
    focusKey = null;
    home = null;
    markFocus();
    if (still) {
      lens = 'fit';
      pan = [0, 0];
      dim = 0;
      fading = null;
      redraw();
    } else {
      lens = 'release'; // zoom, pan and dim settle back as it draws (see draw)
      if (mode === 'focus') resumeSway(performance.now(), 1);
    }
    if (had) options.onRelease?.();
  };

  // ----- Pointer: drag to turn; a press that doesn't move is a click.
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
  // Trackball: where the station's centre is on screen, and viewBox units per CSS px, measured as a drag starts.
  let ball = { x: 0, y: 0, unit: 1 };
  let dragEndedAt = -Infinity;
  /** The turn for a pointer move from (x0, y0) to (x1, y1), CSS px: about the screen axis across the move, except
   *  that far out from the centre, the part of the move that circles it rolls the station instead. */
  const dragTurn = (x0: number, y0: number, x1: number, y1: number): V3 => {
    let dx = x1 - x0, dy = y1 - y0;
    // Measured at the middle of the move, so moving straight back undoes it exactly.
    const rx = (x0 + x1) / 2 - ball.x, ry = (y0 + y1) / 2 - ball.y;
    const r = Math.hypot(rx, ry);
    const w = r ? smoothstep(ROLL_FROM, ROLL_TO, r * ball.unit) : 0;
    let roll = 0;
    if (w > 0) {
      const around = (rx * dy - ry * dx) / r; // px, clockwise on screen
      roll = (-w * around) / r;
      dx += (w * around * ry) / r;
      dy -= (w * around * rx) / r;
    }
    const k = TURN_PER_PX * RAD;
    return [dy * k, dx * k, roll];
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
      letGo();
      if (mode !== 'still') mode = 'drag';
      const box = svg.getBoundingClientRect();
      ball = { x: box.left + (box.width * CX) / 1000, y: box.top + (box.height * CY) / 560, unit: 1000 / (box.width || 1000) };
    }
    q = turn(q, dragTurn(gesture.x, gesture.y, event.clientX, event.clientY));
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    const t = event.timeStamp;
    gesture.samples.push([t, event.clientX, event.clientY]);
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
    dragEndedAt = performance.now();
    if (still) return;
    // Fling: the pointer's speed over the last ~90 ms, as a spin, unless the pointer had stopped.
    const s = g.samples;
    const first = s[0], end = s[s.length - 1];
    spin = [0, 0, 0];
    if (first && end && end[0] > first[0] && event.timeStamp - end[0] < 60) {
      spin = scale(dragTurn(first[1], first[2], end[1], end[2]), 1 / (end[0] - first[0]));
      const rate = length(spin);
      if (rate > MAX_SPIN * RAD) spin = scale(spin, (MAX_SPIN * RAD) / rate);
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

  // ----- Back to rest: Home, or a double-click anywhere but a button.
  const goHome = () => {
    if (zooming) return;
    letGo();
    if (still) {
      q = REST;
      redraw();
      return;
    }
    target = REST;
    easeMs = EASE_HOME_MS;
    mode = 'ease';
  };
  element.addEventListener('dblclick', (event) => {
    if (gesture || performance.now() - dragEndedAt < 350) return; // a double-click, not two quick drags
    if (event.target instanceof Element && event.target.closest('button')) return;
    if (hotKey(event.target)) return; // two clicks on a module that reacts to clicks: they did what clicks do there
    event.preventDefault();
    goHome();
  });

  // ----- Keyboard, while it has focus: arrows turn it as if dragged that way; Q and E (or Shift+←/→) roll it.
  const K = KEY_TURN * RAD;
  const KEYS: Record<string, V3> = {
    ArrowLeft: [0, -K, 0], ArrowRight: [0, K, 0], ArrowUp: [-K, 0, 0], ArrowDown: [K, 0, 0],
    q: [0, 0, K], e: [0, 0, -K], 'Shift+ArrowLeft': [0, 0, K], 'Shift+ArrowRight': [0, 0, -K],
  };
  svg.addEventListener('keydown', (event) => {
    if (zooming || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Home') {
      event.preventDefault();
      goHome();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : (event.shiftKey ? 'Shift+' : '') + event.key;
    const by = KEYS[key] ?? KEYS[event.key];
    if (!by) return;
    event.preventDefault();
    letGo();
    if (still) {
      q = turn(q, by);
      redraw();
      return;
    }
    target = turn(mode === 'ease' ? target : q, by);
    easeMs = EASE_KEY_MS;
    mode = 'ease';
  });

  return {
    element,
    async zoomIn() {
      zooming = true;
      cancelAnimationFrame(frame); // hold still, so the module stays where the camera flies
      cancelAnimationFrame(pending);
      if (broken) {
        const b = camera(drawnAt, zoom, pan).at(ANCHORS[broken]);
        stage.style.transformOrigin = (b[0] / 10).toFixed(1) + '% ' + ((b[1] / 560) * 100).toFixed(1) + '%';
      }
      stage.classList.add('zooming');
      await wait(reducedMotion() ? 0 : 650);
    },
    focus,
    unfocus,
    view: () => ({ orientation: [...(home ?? q)] as Quat }),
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
