/** What a guess rests on. Code decides it, never the model alone. */
export const GUESS_EVIDENCE = [
  'two_sources',
  'stated',
  'paper_date',
  /** It quotes a text, and code did not find the passage there. */
  'unconfirmed',
  'hint',
  'memory',
] as const;
export type GuessEvidence = (typeof GUESS_EVIDENCE)[number];

interface Trial {
  readonly tried: number;
  /** Right within a year. */
  readonly right: number;
}

const HINT: Trial = { tried: 9, right: 3 };

/**
 * How often each kind was right in the trial of 2026-12-29, on 50 questions whose year we knew
 * and the model was not told. Update these when more answers are graded, and then run
 * `pnpm explain years record`.
 */
const TRIALS: Readonly<Record<GuessEvidence, Trial>> = {
  two_sources: { tried: 11, right: 9 },
  stated: { tried: 25, right: 24 },
  paper_date: { tried: 3, right: 1 },
  unconfirmed: { tried: 2, right: 1 },
  hint: HINT,
  // None came up in the trial. It is no better than a hint.
  memory: HINT,
};

/** In percent. One hit and one miss are added, so that a few lucky answers never give 100. */
export function confidenceOf(evidence: GuessEvidence): number {
  const { tried, right } = TRIALS[evidence];
  return Math.round((100 * (right + 1)) / (tried + 2));
}

/** From this confidence on, a guess counts in charts. The weaker ones wait for more research. */
export const ENOUGH_CONFIDENCE = 70;
