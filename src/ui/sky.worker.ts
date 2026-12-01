// Spins the backdrop's planets off the main thread. The page hands over each
// planet's canvas (transferControlToOffscreen), so a redraw here goes straight to
// the compositor and never costs the page (or the code editor) a frame.
import { Spinner } from './planets';

export type SkyMessage =
  | { type: 'add'; sky: number; now: number; planets: { canvas: OffscreenCanvas; index: number }[] }
  | { type: 'remove'; sky: number }
  /** Which sky is on top (only it draws), and whether to draw at all. */
  | { type: 'state'; active: number | null; hidden: boolean; still: boolean };

const skies = new Map<number, Spinner>();
let active: number | null = null;
let hidden = false;
let still = false;
/** The page's clock minus ours, so we agree on which planet is where. */
let offset = 0;
let timer = 0;

function pump() {
  clearTimeout(timer);
  const spinner = active === null ? undefined : skies.get(active);
  if (!spinner || hidden) return;
  const next = spinner.tick((Date.now() + offset) / 1000, performance.now(), still);
  if (Number.isFinite(next)) timer = setTimeout(pump, next) as unknown as number;
}

self.addEventListener('message', (event: MessageEvent<SkyMessage>) => {
  const message = event.data;
  if (message.type === 'add') {
    offset = message.now - Date.now();
    const planets = message.planets.flatMap(({ canvas, index }) => {
      const ctx = canvas.getContext('2d');
      return ctx ? [{ ctx, px: canvas.width, index }] : [];
    });
    skies.set(message.sky, new Spinner(planets));
  } else if (message.type === 'remove') {
    skies.delete(message.sky);
  } else {
    active = message.active;
    hidden = message.hidden;
    still = message.still;
  }
  pump();
});
