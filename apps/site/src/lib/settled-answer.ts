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
 * is true of most, or when they do not agree. Never a guess.
 */
export function answerOf(index: SiteIndex, statement: Statement): Answer | null {
  if (!['H16', 'E23'].includes(headlineOf(index, statement).headline_rule)) return null;
  const answers = new Set(
    (index.positionsByStatement.get(statement.id) ?? []).flatMap((p) => VALUES[p.value] ?? []),
  );
  const [answer] = answers;
  return answers.size === 1 && answer ? answer : null;
}

/** "What", "for which" and the like, at the start of a question or of its main clause. */
const ASKS_FOR_MORE =
  /(^|[,:;] )((for|in|by|to|at|on|from|of|with|about|and|exactly|roughly) )*(what|why|how|which|who|whose)\b/i;

/**
 * "yes" or "no" beside a question that asks for one, and otherwise the word of the source.
 * Questions are written so that "yes" means that the statement holds (SPEC 4.6).
 */
export function answerWord(answer: Answer, question: string | null): string {
  if (!question || ASKS_FOR_MORE.test(question) || answer === 'undecidable') return answer;
  return answer === 'proved' ? 'yes' : 'no';
}

/** A headline of ours that says "Settled", with the direction where a source gives it. */
export function headlineText(index: SiteIndex, statement: Statement): string {
  const { headline_text } = headlineOf(index, statement);
  const answer = answerOf(index, statement);
  return answer ? headline_text.replace(/^Settled, /, `Settled: ${answer}, `) : headline_text;
}
