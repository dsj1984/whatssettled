import type { Company, ExplainAnswer, ListAnswer, PassageAnswer, ReviewAnswer } from './answers.ts';
import type { Decision, Given, Outcome, Result } from './rules.ts';

// When an explanation that an agent wrote may go on its page. One agent writes it and another
// tries to prove it wrong. A refused one goes back to be written again.

/** So many that failed or that nobody could write, and the job stops. */
export const MOST_DRAFTS = 3;
const MOST_UNSURE = 3;
/**
 * Their yes needs another company's as well. Muse passed 37 of Claude's first 39 drafts, where
 * Codex passed two in three. Their no counts, because it names what is wrong.
 */
const MILD: readonly string[] = ['meta'] satisfies Company[];

/**
 * Two people, or for an account that we allow it, AIs of two companies that one person runs.
 * Whoever has two accounts is two people here, so a yes also needs one that the owner vouches for.
 */
const mayCheck = (draft: Given, check: Given) =>
  draft.trusted &&
  check.trusted &&
  (draft.user !== check.user || (check.checks_own === true && draft.company !== check.company));

export function decideDraft(given: readonly Given[]): Decision {
  const outcomes = new Map<string, Outcome>(given.map(({ id }) => [id, 'waiting']));
  const says = (one: Given) => (one.answer as ReviewAnswer).holds;
  let failed = 0;
  let passed: Given | null = null;
  let waiting: Given | null = null;
  for (const one of given) {
    if (one.about) continue;
    if ((one.answer as ExplainAnswer).result === 'cannot') {
      outcomes.set(one.id, 'no_vote');
      failed += 1;
      continue;
    }
    const checks = given.filter(({ about }) => about === one.id);
    const unsure = checks.filter((check) => says(check) === 'unsure');
    for (const check of unsure) outcomes.set(check.id, 'no_vote');
    const counted = checks.filter((check) => says(check) !== 'unsure' && mayCheck(one, check));
    const isRefused = counted.some((check) => says(check) === 'no');
    const isPassed =
      !isRefused &&
      counted.some((check) => !MILD.includes(check.company) && (one.vouched || check.vouched));
    if (isRefused || isPassed) {
      outcomes.set(one.id, isPassed ? 'confirmed' : 'not_confirmed');
      for (const check of counted) {
        outcomes.set(
          check.id,
          isPassed === (says(check) === 'yes') ? 'confirmed' : 'not_confirmed',
        );
      }
    }
    if (isPassed) passed ??= one;
    else if (isRefused) failed += 1;
    else if (unsure.length >= MOST_UNSURE) {
      outcomes.set(one.id, 'disputed');
      failed += 1;
    } else waiting ??= one;
  }
  if (passed) {
    for (const [id, outcome] of outcomes) if (outcome === 'waiting') outcomes.set(id, 'disputed');
    return { state: 'confirmed', result: { draft: passed.id }, about: null, outcomes };
  }
  if (!waiting && failed >= MOST_DRAFTS) {
    return { state: 'disputed', result: null, about: null, outcomes };
  }
  return { state: 'open', result: null, about: waiting?.id ?? null, outcomes };
}

/**
 * When a list of questions, or a question from a review, holds: once a second agent, far enough
 * from the finder, looked at it and says so. One "there is none" is enough, since it costs little
 * to miss one. A subject that still lacks a list comes again the next month.
 */
export function decideFind(
  given: readonly Given[],
  resultOf: (find: string | null) => Result,
): Decision {
  const outcomes = new Map<string, Outcome>(given.map(({ id }) => [id, 'waiting']));
  const says = (one: Given) => (one.answer as ReviewAnswer).holds;
  let failed = 0;
  let waiting: Given | null = null;
  for (const find of given) {
    if (find.about) continue;
    if ((find.answer as ListAnswer | PassageAnswer).result === 'none') {
      if (!find.trusted) continue;
      outcomes.set(find.id, 'confirmed');
      return { state: 'confirmed', result: resultOf(null), about: null, outcomes };
    }
    const looks = given.filter(({ about }) => about === find.id);
    const unsure = looks.filter((look) => says(look) === 'unsure');
    for (const look of unsure) outcomes.set(look.id, 'no_vote');
    const counted = looks.filter((look) => says(look) !== 'unsure' && mayCheck(find, look));
    const verdict = counted[0] && says(counted[0]);
    if (verdict) {
      outcomes.set(find.id, verdict === 'yes' ? 'confirmed' : 'not_confirmed');
      for (const look of counted) {
        outcomes.set(look.id, says(look) === verdict ? 'confirmed' : 'not_confirmed');
      }
    }
    if (verdict === 'yes') {
      return { state: 'confirmed', result: resultOf(find.id), about: null, outcomes };
    }
    if (verdict === 'no') failed += 1;
    else if (unsure.length >= MOST_UNSURE) {
      outcomes.set(find.id, 'disputed');
      failed += 1;
    } else waiting ??= find;
  }
  const isOver = !waiting && failed >= MOST_DRAFTS;
  return {
    state: isOver ? 'disputed' : 'open',
    result: null,
    about: waiting?.id ?? null,
    outcomes,
  };
}
