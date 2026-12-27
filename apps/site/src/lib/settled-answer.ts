import type { Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { headlineOf } from './status.ts';

/** Which way a question was settled. */
export type Answer = 'proved' | 'disproved' | 'undecidable' | 'discarded';

const VALUES: Readonly<Record<string, Answer>> = {
  proved: 'proved',
  disproved: 'disproved',
  independent: 'undecidable',
  discarded: 'discarded',
};

/**
 * Which way it went, from the sources that say so. Null when they only say "solved", which
 * is true of most, or when they do not agree. Never a guess, and never "yes" or "no": a
 * source judges its own statement, and our question may ask for the opposite.
 */
export function answerOf(index: SiteIndex, statement: Statement): Answer | null {
  if (!['H16', 'E23'].includes(headlineOf(index, statement).headline_rule)) return null;
  const answers = new Set(
    (index.positionsByStatement.get(statement.id) ?? []).flatMap((p) => VALUES[p.value] ?? []),
  );
  const [answer] = answers;
  return answers.size === 1 && answer ? answer : null;
}

/** A headline of ours that says "Settled", with the direction where a source gives it. */
export function headlineText(index: SiteIndex, statement: Statement): string {
  const { headline_rule, headline_text } = headlineOf(index, statement);
  // The news below it may be a claimed proof, so we cannot say that we know of none.
  if (headline_rule === 'H13' && index.newsByProblem.has(statement.problem_id)) {
    return 'Listed as open.';
  }
  const answer = answerOf(index, statement);
  return answer ? headline_text.replace(/^Settled, /, `Settled: ${answer}, `) : headline_text;
}
