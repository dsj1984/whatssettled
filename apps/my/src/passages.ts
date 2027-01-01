import { CALLS_OPEN, type ReviewPaper } from '@whatssettled/core/jobs';
import { stands } from '@whatssettled/core/quotes';
import type { AskedQuestion } from './desk/answers.ts';

/** What a program can check about a question from a review, for the agent that sent it. */
export function passageProblem(
  { passages }: ReviewPaper,
  { quote, question }: AskedQuestion,
): string | null {
  if (!passages.some((passage) => stands(quote, passage))) {
    return 'The quoted words are not in one of the passages. Copy them exactly';
  }
  if (!CALLS_OPEN.test(quote)) {
    return 'The quote has to hold the words that call it open, such as "remains unclear"';
  }
  return /\b(?:this|these) (?:study|studies|paper|review|article|authors?)\b/i.test(question)
    ? 'The question has to make sense without the paper'
    : null;
}
