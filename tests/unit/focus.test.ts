// Focus views (module info): each module, turned onto the focus spot, sits whole in the band left of the read
// and between the card rows, with nothing else in front of it, and the rest of the station stays off the panel
// above, the caption below and the window's edge. It's all in the station's viewBox units (1000 × 560), which
// scale with the frame, so this holds at every window size.
import { describe, expect, it } from 'vitest';
import { focusDrawing, MODULES, type ModuleKey } from '../../src/ui/station3d';

type Pt = [number, number];

/** Where the module must sit: inside the frame, short of the read (left 430), inside the leader runs along the card rows (96.8, 463.2). */
const BAND = { left: 20, right: 418, top: 105, bottom: 455 };
/** Where the rest of the station must stay: clear of the panel above (66 px of padding) and the caption below (64 px), no wider
 *  than the frame on the right, and on screen on the left at 1440×900, where 232 px beside a 975 px frame is 238 units. */
const STAGE = { left: -238, right: 1000, top: -50, bottom: 610 };

const inside = (p: Pt, poly: Pt[]) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
const area = (poly: Pt[]) => Math.abs(poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0)) / 2;

/** Faces that butt against a neighbour are covered whatever the view: the spine modules' ends, and Comms' and Cargo's inner ends. */
const abuts = (key: ModuleKey, n: readonly number[]) =>
  ['life', 'water', 'nav', 'crew', 'airlock'].includes(key) ? Math.abs(n[2]) > 0.9 : key === 'comms' ? n[0] < -0.9 : key === 'cargo' ? n[0] > 0.9 : false;

/** How much of the module's own outside shows: sample each of its faces and see whose face is on top there. */
function shown(key: ModuleKey) {
  const { faces } = focusDrawing(key);
  let all = 0, seen = 0;
  faces.forEach((f, i) => {
    if (f.group !== key || abuts(key, f.n)) return;
    const a = area(f.pts);
    const c: Pt = [f.pts.reduce((s, p) => s + p[0], 0) / f.pts.length, f.pts.reduce((s, p) => s + p[1], 0) / f.pts.length];
    const samples: Pt[] = [c, ...f.pts.map((p): Pt => [c[0] + (p[0] - c[0]) * 0.6, c[1] + (p[1] - c[1]) * 0.6])];
    for (const s of samples) {
      const top = faces.slice(i + 1).reverse().find((g) => inside(s, g.pts)) ?? f;
      all += a / samples.length;
      if (top.group === key) seen += a / samples.length;
    }
  });
  return seen / all;
}

const box = (pts: Pt[]) => ({
  left: Math.min(...pts.map((p) => p[0])),
  right: Math.max(...pts.map((p) => p[0])),
  top: Math.min(...pts.map((p) => p[1])),
  bottom: Math.max(...pts.map((p) => p[1])),
});

describe('focus views', () => {
  for (const { key, name } of MODULES) {
    it(name + ' lands whole on the spot, clear of the read and the cards, with nothing in front', () => {
      const { faces, anchor, spot, readLeft } = focusDrawing(key);
      const module = box(faces.filter((f) => f.group === key).flatMap((f) => f.pts));
      expect(module.left).toBeGreaterThanOrEqual(BAND.left);
      expect(module.right).toBeLessThanOrEqual(BAND.right);
      expect(module.top).toBeGreaterThanOrEqual(BAND.top);
      expect(module.bottom).toBeLessThanOrEqual(BAND.bottom);
      // Centred on the spot, with its leader's start in the band so the tether runs right to the read.
      expect(Math.abs((module.left + module.right) / 2 - spot[0])).toBeLessThan(1);
      expect(Math.abs((module.top + module.bottom) / 2 - spot[1])).toBeLessThan(1);
      expect(anchor[0]).toBeGreaterThan(BAND.left);
      expect(anchor[0]).toBeLessThan(readLeft - 40);
      expect(anchor[1]).toBeGreaterThan(BAND.top);
      expect(anchor[1]).toBeLessThan(BAND.bottom);
      // Next to nothing in front of it. Comms' and Life Support's 10 to 11% is the truss running over them.
      expect(shown(key)).toBeGreaterThan(0.88);
      const station = box(faces.flatMap((f) => f.pts));
      expect(station.left).toBeGreaterThanOrEqual(STAGE.left);
      expect(station.right).toBeLessThanOrEqual(STAGE.right);
      expect(station.top).toBeGreaterThanOrEqual(STAGE.top);
      expect(station.bottom).toBeLessThanOrEqual(STAGE.bottom);
    });
  }

  it('turns each module to its own view', () => {
    const views = new Set(MODULES.map((m) => JSON.stringify(focusDrawing(m.key).faces.slice(-3).map((f) => f.pts))));
    expect(views.size).toBe(MODULES.length);
  });
});
