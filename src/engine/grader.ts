// Grades a deployed PR. Runs after the station has restarted from the player's
// files and stored data, so console patches and hand edits to the page are gone
// and only what the PR ships is tested.
import { classify, HINT_PENALTY_MS, rankFor, sizeLimit, timeBand, TIME_BANDS } from './grade';
import { storageSnapshot, type Natives } from './natives';
import { shippedChanges } from './shipped';
import type { CheckResult, GradeReport, PuzzleManifest, TestContext } from './types';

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

export async function runHiddenTests(
  manifest: PuzzleManifest,
  natives: Natives,
  since: number,
  onCheck?: (index: number, result: CheckResult) => void,
): Promise<CheckResult[]> {
  let counter = 0;
  const ctx: TestContext = {
    uid: (prefix) => prefix + '-' + Date.now().toString(36) + '-' + counter++,
    async groundReceived(id) {
      const response = await natives.fetch('/uplink/log', { cache: 'no-store' });
      const body = natives.jsonParse(await response.text());
      return (
        Array.isArray(body?.received) &&
        body.received.some((entry: { id: string; at: number }) => entry.id === id && entry.at >= since)
      );
    },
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
