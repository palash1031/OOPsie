import type { Quality, Rank } from './grade';
import type { Hunk } from './linediff';
import type { LintFinding } from './lint';

export interface TestContext {
  /** A unique id for a probe message, so checks never collide with real traffic. */
  uid(prefix: string): string;
  /**
   * Asks the ground station (service worker) whether it accepted a message since
   * the station booted from the PR, using the real fetch.
   */
  groundReceived(id: string): Promise<boolean>;
}

export interface HiddenTest {
  name: string;
  run(ctx: TestContext): Promise<boolean>;
}

export interface StoryLine {
  afterMs: number;
  who: string;
  color: string;
  text: string;
  shout?: boolean;
}

/**
 * Where a hint's "Show me" button takes the player in the in-game DevTools.
 * It's resolved when clicked, not when the hint is written, so it still lands
 * after the player has edited files, cleared the log or restarted the station.
 * The button's label is made from the target ("Network › uplink",
 * "Sources › config.js › loadConfig()", "Application › station.flags").
 */
export type HintTarget =
  /** Network, with the newest request to this path selected, e.g. '/uplink'. Just the panel if there's none yet. */
  | { panel: 'network'; request: string }
  /**
   * Sources, with `file` open. With `fn` (a station function, written as in fixSites
   * without the "fn:", e.g. 'station.loadConfig'), the cursor goes to the line it
   * starts on in the player's current text. Never a line number: those break once
   * the player edits the file.
   */
  | { panel: 'sources'; file: string; fn?: string }
  /** Application (the station's localStorage), with `key` selected and open if it's still there. */
  | { panel: 'application'; key?: string }
  /** Just the panel. */
  | { panel: 'console' }
  | { panel: 'elements' };

/**
 * One duck hint. The duck says `text` in its bubble, with a "Show me" button
 * when there's a `show` target, and logs `text` to the Console as plain text.
 * Each hint the player asks for adds a minute to their time.
 *
 * An incident's hints are a ladder, in order, from a question to a near-answer.
 * Write five, one per rung (the game counts whatever the manifest has):
 *
 * 1. **Nudge.** A question that turns the player toward the symptom's evidence.
 *    No `show`. "Quack. What is Comms actually sending to Earth?"
 * 2. **Where to look.** The panel, and the thing in it. `show` goes there.
 *    "Quack. Open the Network panel and look at the request headers on /uplink."
 * 3. **Read the evidence aloud.** Quote exactly what the player sees there, explain
 *    any jargon in plain words (a header, a status code), and say why it's an error.
 *    Written for someone who has never opened DevTools. `show` goes to the evidence.
 * 4. **Why.** Where the bad value comes from: one step upstream of the evidence,
 *    as a question or a pointer. `show` goes to that code or data.
 * 5. **Near-answer.** Name the file and function, or the storage key, where the cause
 *    lives and what's wrong with it, so only the edit itself is left to the player.
 *    `show` goes to the Principal fix site.
 *
 * Voice: start with "Quack." and use short, plain sentences. No markup: the text
 * is shown and logged as is.
 */
export interface Hint {
  text: string;
  show?: HintTarget;
}

export interface PuzzleManifest {
  id: string;
  number: number;
  sev: string;
  module: string;
  title: string;
  /** The incident's folder; files are served from /station/<folder>/. */
  folder: string;
  /** Station scripts, in load order. */
  scripts: string[];
  stylesheets: string[];
  /** localStorage the incident starts with. Seeded once per incident, not on every reload. */
  seedStorage: Record<string, string>;
  /**
   * Places a clean fix may touch: "fn:station.loadConfig" (a function),
   * "file:config.js" (code outside functions), "storage:station.flags" (a localStorage key).
   */
  fixSites: string[];
  /** Size in tokens of the reference (Principal) fix. */
  referenceFixSize: number;
  /** The Principal fix, shown in the debrief. */
  reference: { headline: string; where: string; diff: DiffRow[]; explanation: string };
  /** The station module this incident breaks, and its failure status. */
  stationModule: StationModule;
  failure: string;
  /** Details on the page that lands. */
  page: { reportedBy: string; firstSeen: string; crewAffected: string };
  /** One line for when the symptom clears, e.g. "The outbox is moving again." */
  healed: string;
  prTitle: string;
  /** The reviewer's first line when the PR fixes it. */
  reviewOpener: string;
  trail: TrailStep[];
  duck: { intro: string; healed: string };
  symptomPresent(): boolean;
  hiddenTests: HiddenTest[];
  /** The duck's hints, in the order it gives them. See Hint for the five rungs. */
  hints: Hint[];
  story: StoryLine[];
  boot(): void;
}

export type ChangeKind = 'function' | 'file' | 'css' | 'storage';

export interface Change {
  site: string;
  kind: ChangeKind;
  size: number;
  detail: string;
  allowed: boolean;
  sideEffect: boolean;
}

/** Which part of the 3D station an incident breaks. */
export type StationModule = 'life' | 'water' | 'nav' | 'comms' | 'power' | 'airlock' | 'crew' | 'cargo';

export interface DiffRow {
  kind: ' ' | '-' | '+';
  text: string;
}

/** One step of the investigation, shown in the debrief. */
export interface TrailStep {
  tool: string;
  title: string;
  detail: string;
  /** Fix sites that count as fixing it at this step. */
  sites: string[];
  /** The step where the Principal fix happens. */
  principal?: boolean;
}

export interface CheckResult {
  name: string;
  pass: boolean;
  detail?: string;
}

export interface FileDiff {
  file: string;
  hunks: Hunk[];
}

export interface StorageDiff {
  key: string;
  change: 'added' | 'removed' | 'changed';
  /**
   * Leaf-level changes for JSON values (path "lowBandwidthComms", before "true",
   * after "false"); one entry with an empty path for anything else. Values are
   * shown as JSON; null means absent.
   */
  lines: { path: string; before: string | null; after: string | null }[];
}

export interface GradeReport {
  puzzle: string;
  quality: Quality;
  rank: Rank;
  reasons: string[];
  checks: CheckResult[];
  changes: Change[];
  masking: LintFinding[];
  fixSize: number;
  sizeLimit: number;
  time: { elapsedMs: number; hints: number; gradedMs: number; band: string };
  /** What the PR contained, for the review screen. */
  pr: { files: FileDiff[]; storage: StorageDiff[] };
}
