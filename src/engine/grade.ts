// The rubric: how a round ended x graded time -> rank.
export type Quality = 'clean' | 'fixed' | 'mitigated';
/** How a round ended: a shipped PR's quality, or closed as won't fix. */
export type Outcome = Quality | 'wontfix';

/** The ladder, lowest first. */
export const RANKS = ['Fired', 'Intern', 'Junior', 'Mid', 'Senior', 'Staff', 'Principal'] as const;
export type Rank = (typeof RANKS)[number];

export const TIME_BANDS = [
  { label: '2 min or less', maxMs: 2 * 60_000 },
  { label: '2 to 5 min', maxMs: 5 * 60_000 },
  { label: '5 to 10 min', maxMs: 10 * 60_000 },
  { label: 'over 10 min', maxMs: Infinity },
] as const;

type ByBand = readonly [Rank, Rank, Rank, Rank];

/**
 * The one source of truth for ranks: rankFor reads it, and the debrief draws it.
 * One rank per step down in quality or per slower band. Mitigated tops out at
 * Junior because the bug is still there. Won't fix is Fired, however fast.
 */
export const RANK_MATRIX: Readonly<Record<Outcome, ByBand>> = {
  clean: ['Principal', 'Staff', 'Senior', 'Mid'],
  fixed: ['Staff', 'Senior', 'Mid', 'Junior'],
  mitigated: ['Junior', 'Junior', 'Junior', 'Intern'],
  wontfix: ['Fired', 'Fired', 'Fired', 'Fired'],
};

/** The matrix's rows, top to bottom. */
export const OUTCOMES: readonly Outcome[] = ['clean', 'fixed', 'mitigated', 'wontfix'];

export const HINT_PENALTY_MS = 60_000;

export function timeBand(gradedMs: number): number {
  return TIME_BANDS.findIndex((band) => gradedMs <= band.maxMs);
}

export function rankFor(outcome: Outcome, gradedMs: number): Rank {
  return RANK_MATRIX[outcome][timeBand(gradedMs)];
}

export interface ClassifyInput {
  testsPassed: boolean;
  sideEffects: number;
  downstream: number;
  masking: number;
  fixSize: number;
  referenceFixSize: number;
}

export function sizeLimit(referenceFixSize: number): number {
  return Math.max(2, referenceFixSize * 2);
}

export function classify(input: ClassifyInput): { quality: Quality; reasons: string[] } {
  if (!input.testsPassed) {
    return { quality: 'mitigated', reasons: ['The symptom is gone but the cause is still there: hidden checks failed'] };
  }
  const reasons: string[] = [];
  if (input.sideEffects > 0) reasons.push('Changed things outside the fix (side effects)');
  if (input.downstream > 0) reasons.push('Patched code downstream instead of fixing the cause');
  if (input.masking > 0) reasons.push('Code that hides errors instead of fixing them');
  if (input.fixSize > sizeLimit(input.referenceFixSize)) {
    reasons.push('Fix is ' + input.fixSize + ' tokens; the reference fix is ' + input.referenceFixSize);
  }
  return { quality: reasons.length ? 'fixed' : 'clean', reasons };
}
