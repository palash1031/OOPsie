import type { Quality, Rank } from './grade';
import type { Hunk } from './linediff';
import type { LintFinding } from './lint';

/** Something Earth accepted: what a ground handler logged with g.accept(kind, id, data). */
export interface GroundEntry {
  kind: string;
  id: string;
  /** When Earth accepted it (ms since 1970). */
  at: number;
  data: any;
}

export interface TestContext {
  /** A unique id for a probe message, so checks never collide with real traffic. */
  uid(prefix: string): string;
  /**
   * Whether the ground station (service worker) accepted anything with this id
   * since the station booted from the PR. Reads the ground log with the real fetch.
   */
  groundReceived(id: string): Promise<boolean>;
  /** What Earth accepted since the station booted from the PR, oldest first; only `kind` if given. */
  ground(kind?: string): Promise<GroundEntry[]>;
  /**
   * A real crew tap: scrolls the element into view, finds what's on top at its
   * centre, and sends that element pointerdown, mousedown, pointerup, mouseup and
   * click. Something covering the element takes the tap instead, as it would for
   * the crew. Resolves false if the element is missing or has no size, true otherwise.
   */
  tap(selector: string): Promise<boolean>;
  /** Waits, e.g. for the station's next scheduled tick. Keep it under 3000: each check gets 4 s. */
  wait(ms: number): Promise<void>;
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

/**
 * What the home page knows about an incident: src/puzzles/<id>/meta.ts. No
 * answers in here, because the home page bundles every incident's meta to pick
 * today's. The catalogue lint fails a meta with any other field.
 */
export interface IncidentMeta {
  /** Also the folder name: public/station/<id>/, public/ground/<id>.js, src/puzzles/<id>/. */
  id: string;
  /** The incident's label for life. It also sets the air date (src/puzzles/rotation.ts). */
  number: number;
  /** Only to re-date an incident (YYYY-MM-DD). Otherwise its number decides when it airs. */
  date?: string;
  sev: string;
  /** The module's name as the page shows it, e.g. "Propulsion & Nav". */
  module: string;
  /** The station module this incident breaks. */
  stationModule: StationModule;
  title: string;
  /** The module's failure status on the station, e.g. "Uplink lost". */
  failure: string;
  /** Details on the page that lands. */
  page: { reportedBy: string; firstSeen: string; crewAffected: string };
  /** The station's caption once the shift is done: repaired (Clean or Fixed), or mitigated. */
  captions: { repaired: string; mitigated: string };
}

/** A console warning or error that's a real clue, so the Console-clean check allows it. */
export interface ClueAllow {
  level: 'warn' | 'error';
  /**
   * Matched against the message. Uncaught errors count as errors. Chrome's own
   * "Failed to load resource: … status of NNN" line is allowed when NNN appears in a clue.
   */
  text: RegExp;
}

/** One step of a machine-applicable fix (tests/e2e/incidents.spec.ts and the catalogue lint apply them). */
export type FixAction =
  /** Edits a station file: `find` must occur exactly once. */
  | { edit: string; find: string; replace: string }
  /** Adds text to the end of a station file. */
  | { edit: string; append: string }
  /** Sets a localStorage key to this raw value; null removes it. */
  | { storage: string; set: string | null }
  /** Sets one leaf of a JSON value in localStorage, by path ("a.b.0.c"). */
  | { storage: string; json: string; value: unknown }
  /** Runs in the page. Never ships. */
  | { console: string }
  /** localStorage.clear(). */
  | { clearStorage: true };

export interface FixPath {
  name: string;
  actions: FixAction[];
  expect: 'clean' | 'fixed' | 'mitigated';
  /** The exact list of changed sites, sorted. */
  sites?: string[];
  /** Mitigated paths: the exact list of hidden checks that fail. */
  failed?: string[];
  /** Fixed paths: the grader's reasons, one pattern per reason. */
  reasons?: RegExp[];
}

/** Every way through the incident that the tests apply, from the Principal fix to the ones that grade lower. */
export interface Verification {
  /** The Principal fix: expect 'clean', and its size must equal referenceFixSize. */
  reference: FixPath;
  /** Other Clean fixes, if any. */
  clean?: FixPath[];
  /** The tempting patch: expect 'mitigated'. It must heal the screen first. */
  tempting: FixPath;
  /** The heavy-handed fix: expect 'fixed'. It must heal the screen and pass every check. */
  heavy: FixPath;
}

/** Everything about an incident. src/puzzles/<id>/manifest.ts spreads its meta and adds the rest. */
export interface PuzzleManifest extends IncidentMeta {
  /** The incident's folder (its id); files are served from /station/<folder>/. */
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
  /**
   * The station's app: its name ("Helm"), the id of its root element (`<main id="helm">`,
   * the light DOM that Elements inspects), and an optional HTML comment put just before
   * that root, seen only in the browser's own Elements.
   */
  app: { name: string; rootId: string; comment?: string };
  /** Console warnings and errors that are real clues. Anything else in the Console fails the incident's tests. */
  clues: ClueAllow[];
  /** One line for when the symptom clears, e.g. "The outbox is moving again." */
  healed: string;
  prTitle: string;
  /** The reviewer's first line when the PR fixes it. */
  reviewOpener: string;
  trail: TrailStep[];
  duck: { intro: string; healed: string };
  /** The station is up and drawn far enough to show the symptom. The tests wait on it. Reads only the DOM. */
  booted(): boolean;
  /** Reads only the DOM. True at boot, or within 3 s of it, until something clears the symptom. */
  symptomPresent(): boolean;
  /** Three, read from the ground log (and ctx.tap): the broken flow again, the second consumer, a fresh probe. */
  hiddenTests: HiddenTest[];
  /** The duck's hints, in the order it gives them. See Hint for the five rungs. */
  hints: Hint[];
  story: StoryLine[];
  /** The fix paths the tests apply (tests/e2e/incidents.spec.ts). */
  verify: Verification;
  /** Starts the station. Default: station.boot(). */
  boot?(): void;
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
