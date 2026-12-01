// The backdrop's planets: invented low-poly icospheres that spin on their own
// axis, and the schedule of who crosses the screen when. Shared by the page
// (space.ts) and the worker that draws them (sky.worker.ts), so no DOM here.
//
// Everything is a function of the wall clock (seconds since the epoch), so the
// page, the worker and the CSS animations agree on which planet is where.

type V3 = [number, number, number];
type RGB = [number, number, number];
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function seeded(seed: number) {
  seed = Math.abs(Math.floor(seed)) % 2147483646 || 1;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** A stable 0..1 hash of two integers. */
function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

const unit = (v: V3): V3 => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (c: number[]) => 'rgb(' + c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',') + ')';
const mod = (a: number, n: number) => ((a % n) + n) % n;

export interface Design {
  /** Half the canvas box, in planet radii: 1.1 for a bare planet, about 2.2 with a ring. */
  extent: number;
  roll: number;
  tilt: number;
  /** Latitude bands, south to north (gas giants). */
  bands?: string[];
  /** Random per-facet colours (rocky planets and moons). */
  palette?: string[];
  /** A storm: the facets around one spot on the surface, so the spin reads on a banded giant. */
  spot?: string;
  ring?: [number, number];
  ringColors?: string[];
}

export interface Slot {
  /** Canvas box, px. */
  size: number;
  /** Resting place (what reduced motion shows): CSS lengths for left and top. */
  x: string;
  y: string;
  /** Seconds per pass, including the wait off screen. Divides 86400, so the daily clock never jumps. */
  dur: number;
  /** Offset of this slot's passes, seconds. */
  phase: number;
  /** Vertical drift over one crossing (CSS length). */
  rise: string;
  /** Where the planet's centre may cross, in vh. */
  lane: [number, number];
  /** Seconds per turn about its own axis. */
  spin: number;
  /** The first design is the resting one; passes cycle through them all. */
  designs: Design[];
  /** Not shown at rest (reduced motion). */
  extra?: boolean;
}

/** Share of a pass spent crossing the screen; the rest is spent off screen (see planet-cross in theme.css). */
export const CROSS = 0.85;
/** Where in a pass the next planet is swapped in: halfway through the wait off screen. */
const SWAP = CROSS + (1 - CROSS) / 2;

export const SLOTS: Slot[] = [
  {
    // The near giant, low across the bottom: the biggest and fastest.
    size: 480, x: '-7vw', y: 'calc(112vh - 480px)', dur: 360, phase: -170, rise: '-7vh', lane: [80, 96], spin: 150,
    designs: [
      { extent: 2.2, roll: 0.42, tilt: 0.38, bands: ['#2B7A8A', '#3A9DA1', '#25697A', '#46AFAB', '#2E8494', '#3A9DA1'], spot: '#7FD3C6', ring: [1.38, 2.05], ringColors: ['#C8B27C', '#B09A66', '#D6C391'] },
      { extent: 1.55, roll: -0.25, tilt: 0.3, bands: ['#9E5633', '#C77B45', '#E0A060', '#B5653A', '#E8B77A', '#C77B45', '#E0A060'], spot: '#F4DDB0' },
      { extent: 2.2, roll: -0.35, tilt: 0.46, bands: ['#4E4290', '#5B4C9E', '#7464B8', '#5B4C9E', '#8A7BCB', '#6656AA'], spot: '#B9AEEA', ring: [1.45, 1.95], ringColors: ['#9FD8E8', '#7FB8CC', '#B8E6F0'] },
    ],
  },
  {
    // A mid-size rocky world, upper right at rest. Kept to the top third so it doesn't sit behind the splash title.
    size: 150, x: 'calc(95vw - 150px)', y: '7vh', dur: 540, phase: -40, rise: '-5vh', lane: [12, 30], spin: 80,
    designs: [
      { extent: 1.1, roll: 0.2, tilt: -0.35, palette: ['#A94B72', '#BC5E86', '#94406A', '#C46A8E'] },
      { extent: 1.1, roll: -0.3, tilt: 0.25, palette: ['#2F6FB0', '#2A5F9E', '#3C86C4', '#2F6FB0', '#4FA36A', '#5DB07A', '#E8EEF6'] },
      { extent: 1.1, roll: 0.45, tilt: -0.2, palette: ['#BFD9EA', '#A9C8DE', '#D7E8F3', '#8FB3CE'] },
      { extent: 1.1, roll: 0.1, tilt: 0.4, palette: ['#B4553D', '#C8664A', '#9E4632', '#D27A5A'] },
    ],
  },
  {
    // A small moon, top right at rest.
    size: 56, x: 'calc(83vw - 56px)', y: '3vh', dur: 720, phase: -610, rise: '-4vh', lane: [6, 36], spin: 60,
    designs: [
      { extent: 1.1, roll: 0.6, tilt: 0.2, palette: ['#8A84C4', '#7B75B6', '#9A95D0'] },
      { extent: 1.1, roll: 0.3, tilt: -0.3, palette: ['#8D93A3', '#7A8091', '#A0A6B5'] },
      { extent: 1.1, roll: -0.4, tilt: 0.1, palette: ['#6FC7A8', '#5DB394', '#86D6BA'] },
    ],
  },
  {
    // A tiny far ember, left at rest: the slowest.
    size: 30, x: '13vw', y: '22vh', dur: 960, phase: -150, rise: '10vh', lane: [12, 82], spin: 45,
    designs: [
      { extent: 1.1, roll: 0.1, tilt: 0.5, palette: ['#E08A4A', '#C9733A', '#EB9C5E'] },
      { extent: 1.1, roll: -0.2, tilt: 0.2, palette: ['#E8C25A', '#D4AC45', '#F0D27A'] },
      { extent: 1.1, roll: 0.3, tilt: -0.4, palette: ['#E0705A', '#CC5E4A', '#EC8670'] },
    ],
  },
  {
    // A distant one that only comes by now and then (off screen at rest).
    size: 120, x: '110vw', y: '30vh', dur: 600, phase: -480, rise: '5vh', lane: [10, 24], spin: 100, extra: true,
    designs: [
      { extent: 2.2, roll: 0.5, tilt: 0.42, bands: ['#2F7AA3', '#3E8FB8', '#5AA9CF', '#3E8FB8'], spot: '#A8DDF0', ring: [1.4, 2.0], ringColors: ['#E0C7A0', '#C9AE84'] },
      { extent: 1.1, roll: -0.2, tilt: 0.3, palette: ['#5E9E5A', '#4C8A4A', '#73B26C'] },
      { extent: 2.2, roll: -0.45, tilt: 0.35, bands: ['#B0567A', '#C9708F', '#9C4A6B', '#D98AA4'], ring: [1.5, 1.9], ringColors: ['#E6D2F0', '#CDB6DC'] },
    ],
  },
];

/** Where a slot is in its passes at `clock` (seconds): which planet (pass), and how far across (0..1). */
export function passAt(slot: Slot, clock: number) {
  const elapsed = clock - slot.phase;
  return {
    pass: Math.floor(elapsed / slot.dur + (1 - SWAP)),
    progress: mod(elapsed, slot.dur) / slot.dur,
    /** Seconds until the next planet swaps in. */
    untilSwap: (mod(SWAP - mod(elapsed, slot.dur) / slot.dur, 1) || 1) * slot.dur,
  };
}

/** The top (CSS) of a slot's planet on a given pass. */
export function laneTop(slot: Slot, index: number, pass: number): string {
  const centre = slot.lane[0] + hash(pass, index + 11) * (slot.lane[1] - slot.lane[0]);
  return 'calc(' + centre.toFixed(1) + 'vh - ' + slot.size / 2 + 'px)';
}

// ---------- Drawing ----------

/** A once-subdivided icosphere: 42 vertices, 80 faces. */
function icosphere(): { V: V3[]; T: number[][] } {
  const g = (1 + Math.sqrt(5)) / 2;
  const V: V3[] = ([
    [-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g],
    [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1],
  ] as V3[]).map(unit);
  const T0 = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const cache: Record<string, number> = {};
  const mid = (a: number, b: number) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (cache[key] === undefined) {
      V.push(unit([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]));
      cache[key] = V.length - 1;
    }
    return cache[key];
  };
  const T: number[][] = [];
  for (const t of T0) {
    const ab = mid(t[0], t[1]), bc = mid(t[1], t[2]), ca = mid(t[2], t[0]);
    T.push([t[0], ab, ca], [t[1], bc, ab], [t[2], ca, bc], [ab, bc, ca]);
  }
  return { V, T };
}

const SPHERE = icosphere();
const CENTERS: V3[] = SPHERE.T.map(([a, b, c]) => {
  const V = SPHERE.V;
  return unit([(V[a][0] + V[b][0] + V[c][0]) / 3, (V[a][1] + V[b][1] + V[c][1]) / 3, (V[a][2] + V[b][2] + V[c][2]) / 3]);
});
const LIGHT = unit([-0.62, 0.55, 0.56]);
const NIGHT: RGB = [8, 10, 26];

interface Prepared {
  extent: number;
  cr: number;
  sr: number;
  cq: number;
  sq: number;
  colors: RGB[];
  ringBack: { pts: number[]; fill: string }[];
  ringFront: { pts: number[]; fill: string }[];
}

/** Roll about the view axis, then tilt toward the viewer. */
function orient(p: Prepared, v: V3): V3 {
  const x1 = v[0] * p.cr - v[1] * p.sr;
  const y1 = v[0] * p.sr + v[1] * p.cr;
  return [x1, y1 * p.cq - v[2] * p.sq, y1 * p.sq + v[2] * p.cq];
}

/** Everything about a planet that doesn't change as it spins: facet colours and the ring. */
function prepare(d: Design, seed: number): Prepared {
  const rnd = seeded(seed);
  const spotDir = unit([Math.cos(1.1), -0.3, Math.sin(1.1)]);
  const colors = CENTERS.map((c): RGB => {
    if (d.spot && c[0] * spotDir[0] + c[1] * spotDir[1] + c[2] * spotDir[2] > 0.93) return hex(d.spot);
    if (d.bands) return hex(d.bands[Math.min(d.bands.length - 1, Math.floor(((c[1] + 1) / 2) * d.bands.length))]);
    return hex(d.palette![Math.floor(rnd() * d.palette!.length)]);
  });
  const p: Prepared = {
    extent: d.extent, cr: Math.cos(d.roll), sr: Math.sin(d.roll), cq: Math.cos(d.tilt), sq: Math.sin(d.tilt),
    colors, ringBack: [], ringFront: [],
  };
  if (d.ring) {
    const segs = 36;
    const [ri, ro] = d.ring;
    const nr = orient(p, [0, 1, 0]);
    const k = 0.45 + 0.55 * Math.abs(nr[0] * LIGHT[0] + nr[1] * LIGHT[1] + nr[2] * LIGHT[2]);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const q = ([
        [Math.cos(a0) * ri, 0, Math.sin(a0) * ri],
        [Math.cos(a1) * ri, 0, Math.sin(a1) * ri],
        [Math.cos(a1) * ro, 0, Math.sin(a1) * ro],
        [Math.cos(a0) * ro, 0, Math.sin(a0) * ro],
      ] as V3[]).map((v) => orient(p, v));
      const zc = (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4;
      const poly = { pts: q.flatMap((v) => [v[0], v[1]]), fill: rgb(hex(d.ringColors![i % d.ringColors!.length]).map((v) => v * k)) };
      (zc < 0 ? p.ringBack : p.ringFront).push(poly);
    }
  }
  return p;
}

const scratch: V3[] = SPHERE.V.map(() => [0, 0, 0]);

/** Draws the planet spun by `angle` (radians) about its own axis, lit from the upper left. */
function drawPlanet(ctx: Ctx2D, px: number, p: Prepared, angle: number) {
  const s = px / 2 / p.extent;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, px, px);
  ctx.setTransform(s, 0, 0, -s, px / 2, px / 2);
  ctx.lineWidth = Math.max(0.012, 0.6 / s);
  ctx.lineJoin = 'round';
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const spin = (v: V3): V3 => orient(p, [v[0] * ca + v[2] * sa, v[1], -v[0] * sa + v[2] * ca]);
  SPHERE.V.forEach((v, i) => (scratch[i] = spin(v)));
  const poly = (pts: number[], fill: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  for (const r of p.ringBack) poly(r.pts, r.fill);
  const body: { z: number; t: number[]; fill: string }[] = [];
  SPHERE.T.forEach((t, i) => {
    const n = spin(CENTERS[i]);
    if (n[2] <= 0) return;
    const d = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    const k = 0.16 + 0.9 * d;
    body.push({ z: n[2], t, fill: rgb(p.colors[i].map((v, j) => v * k + NIGHT[j] * Math.max(0, 1 - k))) });
  });
  body.sort((a, b) => a.z - b.z);
  for (const f of body) {
    const a = scratch[f.t[0]], b = scratch[f.t[1]], c = scratch[f.t[2]];
    poly([a[0], a[1], b[0], b[1], c[0], c[1]], f.fill);
  }
  for (const r of p.ringFront) poly(r.pts, r.fill);
}

// ---------- Spinning a sky's planets ----------

interface Spinning {
  slot: Slot;
  index: number;
  ctx: Ctx2D;
  px: number;
  pass: number;
  prepared: Prepared | null;
  /** ms between redraws while on screen: enough that the equator moves under a pixel per step. */
  every: number;
  next: number;
}

/** Redraws one sky's planet canvases as they spin; skips any that are off screen. */
export class Spinner {
  private planets: Spinning[];
  private still: boolean | null = null;

  constructor(canvases: { ctx: Ctx2D; px: number; index: number }[]) {
    this.planets = canvases.map(({ ctx, px, index }) => {
      const slot = SLOTS[index];
      const radius = slot.size / 2 / Math.min(...slot.designs.map((d) => d.extent));
      const fps = Math.max(2, Math.min(12, Math.ceil((2 * Math.PI * radius) / slot.spin / 0.6)));
      return { slot, index, ctx, px, pass: NaN, prepared: null, every: 1000 / fps, next: 0 };
    });
  }

  /** Draws whatever is due at `clock` (s) / `now` (ms, monotonic); returns ms until the next draw. */
  tick(clock: number, now: number, still: boolean): number {
    if (still !== this.still) {
      this.still = still;
      for (const p of this.planets) p.pass = NaN;
    }
    if (still) {
      // At rest: the first design of each slot, drawn once.
      for (const p of this.planets) {
        if (!Number.isNaN(p.pass)) continue;
        p.pass = -1;
        p.prepared = prepare(p.slot.designs[0], 7 + p.index);
        if (!p.slot.extra) drawPlanet(p.ctx, p.px, p.prepared, 0.6);
      }
      return Infinity;
    }
    let wake = Infinity;
    for (const p of this.planets) {
      const { slot } = p;
      const { pass, progress, untilSwap } = passAt(slot, clock);
      let fresh = false;
      if (pass !== p.pass) {
        p.pass = pass;
        const design = slot.designs[mod(pass, slot.designs.length)];
        const jitter = (hash(p.index, pass) - 0.5) * 0.5;
        p.prepared = prepare({ ...design, roll: design.roll + jitter, tilt: design.tilt - jitter * 0.6 }, pass * 31 + p.index);
        fresh = true;
      }
      const onScreen = progress < CROSS;
      if (p.prepared && (fresh || (onScreen && now >= p.next))) {
        const angle = (clock / slot.spin) * Math.PI * 2 + hash(p.index + 5, pass) * Math.PI * 2;
        drawPlanet(p.ctx, p.px, p.prepared, angle);
        p.next = now + p.every;
      }
      if (onScreen) wake = Math.min(wake, p.next - now);
      else wake = Math.min(wake, Math.min(untilSwap, (1 - progress) * slot.dur) * 1000 + 20);
    }
    return Math.max(16, wake);
  }
}
