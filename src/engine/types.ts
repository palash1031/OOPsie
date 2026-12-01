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
  hints: string[];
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
