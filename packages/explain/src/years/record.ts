import { confidenceOf, type Guess } from '@whatssettled/core';
import { READER } from './finder.ts';
import type { YearGuess, YearState } from './state.ts';

const KIND = 'settled_year';
const isWeb = (url: string) => /^https?:/.test(url) && URL.canParse(url);

/** The guess with the best evidence, and the later one of two that are alike. */
function strongest(guesses: readonly YearGuess[]): YearGuess | undefined {
  return guesses
    .filter(({ best }) => best !== null)
    .toSorted((a, b) => confidenceOf(a.evidence) - confidenceOf(b.evidence))
    .at(-1);
}

export interface Known {
  /** The rows there are. */
  readonly rows: readonly Guess[];
  /** The problems that a row can point to. */
  readonly problems: ReadonlySet<string>;
  readonly now: Date;
}

/**
 * The table of guesses, brought up to date with what the finder found. Confidence is worked out
 * again for every row, so grading more answers corrects the older ones too. A row that somebody
 * else found stays unless ours is stronger.
 */
export function guessesFrom({ results }: YearState, { rows, problems, now }: Known): Guess[] {
  const guesses = new Map(
    rows.map((row) => [
      `${row.problem_id} ${row.kind}`,
      { ...row, confidence: confidenceOf(row.evidence) },
    ]),
  );
  for (const { problem_id, prompt_version, blind, guesses: found } of results) {
    const top = strongest(found);
    if (blind || !top || top.best === null || !problems.has(problem_id)) continue;
    // A question that is settled was not settled in the future.
    if (top.best > now.getUTCFullYear()) continue;
    const key = `${problem_id} ${KIND}`;
    const before = guesses.get(key);
    const confidence = confidenceOf(top.evidence);
    const isOurs = before?.prompt_version === prompt_version;
    if (before && !isOurs && before.confidence >= confidence) continue;
    guesses.set(key, {
      problem_id,
      kind: KIND,
      best: top.best,
      earliest: Math.min(top.best, top.earliest ?? top.best),
      latest: Math.max(top.best, top.latest ?? top.best),
      confidence,
      evidence: top.evidence,
      quotes_json: top.quotes
        .filter(({ url, confirmed }) => confirmed && isWeb(url))
        .map(({ url, quote }) => ({ url, quote })),
      model: READER,
      prompt_version,
      created_at: isOurs ? before.created_at : now.toISOString(),
    });
  }
  return [...guesses.values()];
}
