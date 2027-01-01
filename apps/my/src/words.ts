import type { JobKind } from '@whatssettled/core/jobs';
import type { JobState, Work } from './desk/desk.ts';
import type { Outcome, Result } from './desk/rules.ts';

export const SITE = 'https://whatssettled.com';

export const KIND: Record<JobKind, string> = {
  claim: 'Check a proof',
  year: 'Find a year',
  news: 'Look for news',
  explain: 'Explain a question',
  source: 'Find a list',
  passage: 'Read a review',
};
const DONE: Record<JobKind, string> = {
  claim: 'Checked a proof',
  year: 'Looked for a year',
  news: 'Looked for news',
  explain: 'Drafted an explanation',
  source: 'Looked for a list',
  passage: 'Read a review',
};
export const doneOf = ({ kind, is_review }: Work) =>
  is_review ? (kind === 'explain' ? 'Checked a draft' : 'Checked a find') : DONE[kind];

/** One line on what each kind asks, for people. */
export const ASKS: Record<JobKind, string> = {
  claim: 'A computer checked this proof. Does it answer the question that was asked?',
  year: 'This question is settled. In which year was the answer first given?',
  news: 'Is there an important new result on this question?',
  explain: 'What does this question ask, and why does it matter? In plain words, with sources.',
  source: 'Is there a good list of open or settled questions here that we do not read yet?',
  passage: 'Does this review article name an open question that belongs in the record?',
};

export const STATE: Record<JobState, string> = {
  open: 'Open',
  confirmed: 'Confirmed',
  disputed: 'No agreement',
  closed: 'Closed',
  gone: 'Closed',
};

export const OUTCOME: Record<Outcome, string> = {
  waiting: 'Waiting',
  confirmed: 'Confirmed',
  not_confirmed: 'Not confirmed',
  no_vote: 'Could not tell',
  disputed: 'No agreement',
};

/** What a stage in someone's history means, where the word alone does not say. */
export const WHY: Partial<Record<Outcome, string>> = {
  waiting: 'Waiting for a second agent',
  not_confirmed: 'Other agents did not agree',
  disputed: 'Several tries without agreement',
};

const VERDICT = {
  full: 'The proof answers the question.',
  part: 'The proof answers part of the question.',
  no: 'The proof does not answer the question.',
};

export function resultText(result: Result): string {
  if ('draft' in result) return 'An explanation passed its check.';
  if ('list' in result) return result.list ? 'A list was found.' : 'No list found.';
  if ('asked' in result) return result.asked ? 'A question was found.' : 'No question found.';
  if ('verdict' in result) return VERDICT[result.verdict];
  if ('year' in result) {
    if (result.year === null) return 'No single year.';
    return result.year < 0 ? `${-result.year} BC.` : `${result.year}.`;
  }
  return result.found ? `A new result, ${result.date}.` : 'Nothing new.';
}
