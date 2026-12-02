// Grades a deployed PR. Runs after the station has restarted from the player's
// files and stored data, so console patches and hand edits to the page are gone
// and only what the PR ships is tested.
import { classify, HINT_PENALTY_MS, rankFor, sizeLimit, timeBand, TIME_BANDS } from './grade';
import { storageSnapshot, type Natives } from './natives';
import { shippedChanges } from './shipped';
import type { CheckResult, GradeReport, GroundEntry, PuzzleManifest, TestContext } from './types';

const TEST_TIMEOUT_MS = 4000;

export interface GradeInput {
  manifest: PuzzleManifest;
  /** Original file contents, from the build-time snapshot. */
  originals: Record<string, string>;
  edits: Record<string, string>;
  natives: Natives;
  /** When the station booted from the PR. Ground station traffic before this doesn't count. */
  bootedAt: number;
  startedAt: number;
  /** When the player opened the PR. */
  submittedAt: number;
  hints: number;
  /** Called as each hidden check finishes, for the deploy screen. */
  onCheck?: (index: number, result: CheckResult) => void;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * A real crew tap on the station: hit-tests the element's centre and sends the
 * whole pointer sequence to whatever is on top there. The game's own layers (the
 * deploy screen over everything, in #oopsie's shadow root) don't count as on top.
 */
async function tap(selector: string): Promise<boolean> {
  const target = document.querySelector<HTMLElement>(selector);
  if (!target) return false;
  target.scrollIntoView({ block: 'center', inline: 'center' });
  await nextFrame();
  const box = target.getBoundingClientRect();
  if (!box.width || !box.height) return false;
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const game = document.getElementById('oopsie');
  const top = document.elementsFromPoint(x, y).find((el) => el !== game) ?? target;
  const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, view: window };
  const pointer = { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  top.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
  top.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1 }));
  top.dispatchEvent(new PointerEvent('pointerup', pointer));
  top.dispatchEvent(new MouseEvent('mouseup', init));
  top.dispatchEvent(new MouseEvent('click', init));
  return true;
}

export async function runHiddenTests(
  manifest: PuzzleManifest,
  natives: Natives,
  since: number,
  onCheck?: (index: number, result: CheckResult) => void,
): Promise<CheckResult[]> {
  let counter = 0;
  /** What Earth accepted since the deploy booted, read with the fetch captured before any station code ran. */
  const ground = async (kind?: string): Promise<GroundEntry[]> => {
    const response = await natives.fetch('/__ground/log', { cache: 'no-store' });
    const body = natives.jsonParse(await response.text());
    const entries: GroundEntry[] = Array.isArray(body?.entries) ? body.entries : [];
    return entries.filter((entry) => entry.at >= since && (!kind || entry.kind === kind));
  };
  const ctx: TestContext = {
    uid: (prefix) => prefix + '-' + Date.now().toString(36) + '-' + counter++,
    ground,
    groundReceived: async (id) => (await ground()).some((entry) => entry.id === id),
    tap,
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
  const results: CheckResult[] = [];
  for (const test of manifest.hiddenTests) {
    let result: CheckResult;
    try {
      const pass = await withTimeout(test.run(ctx), TEST_TIMEOUT_MS, false);
      result = { name: test.name, pass: pass === true };
    } catch (error) {
      result = { name: test.name, pass: false, detail: error instanceof Error ? error.message : String(error) };
    }
    results.push(result);
    onCheck?.(results.length - 1, result);
  }
  return results;
}

export async function grade(input: GradeInput): Promise<GradeReport> {
  const { manifest, natives } = input;
  const shipped = shippedChanges({
    fixSites: manifest.fixSites,
    originals: input.originals,
    edits: input.edits,
    seedStorage: manifest.seedStorage,
    storage: storageSnapshot(natives),
  });
  const checks = await runHiddenTests(manifest, natives, input.bootedAt, input.onCheck);
  const fixSize = shipped.changes.reduce((sum, change) => sum + change.size, 0);
  const { quality, reasons } = classify({
    testsPassed: checks.every((check) => check.pass),
    sideEffects: shipped.changes.filter((c) => c.sideEffect).length,
    downstream: shipped.changes.filter((c) => !c.allowed && c.kind === 'function').length,
    masking: shipped.masking.length,
    fixSize,
    referenceFixSize: manifest.referenceFixSize,
  });

  const elapsedMs = Math.max(0, input.submittedAt - input.startedAt);
  const gradedMs = elapsedMs + input.hints * HINT_PENALTY_MS;
  return {
    puzzle: manifest.id,
    quality,
    rank: rankFor(quality, gradedMs),
    reasons,
    checks,
    changes: shipped.changes,
    masking: shipped.masking,
    fixSize,
    sizeLimit: sizeLimit(manifest.referenceFixSize),
    time: { elapsedMs, hints: input.hints, gradedMs, band: TIME_BANDS[timeBand(gradedMs)].label },
    pr: shipped.pr,
  };
}
