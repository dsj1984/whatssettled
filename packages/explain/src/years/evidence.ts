import type { GuessEvidence } from '@whatssettled/core';
import type { YearReply } from './schema.ts';
import type { YearGuess } from './state.ts';

export interface ReadText {
  readonly url: string;
  readonly text: string;
}

function hostOf(url: string): string {
  return URL.parse(url)?.hostname.replace(/^www\./, '') ?? url;
}

/** What a year rests on, by the passages that code found. */
export function evidenceOf(
  { best, basis }: Pick<YearReply, 'best' | 'basis'>,
  quotes: YearGuess['quotes'],
): GuessEvidence {
  const confirmed = quotes.filter((each) => each.confirmed);
  if (confirmed.length === 0) return quotes.length > 0 ? 'unconfirmed' : 'memory';
  if (basis === 'memory' || basis === 'hint') return 'hint';
  const naming = confirmed.filter(({ quote }) => quote.includes(String(Math.abs(best ?? 0))));
  if (naming.length === 0) return 'hint';
  if (basis === 'paper_date') return 'paper_date';
  // Our own note was written from the other texts, so it is no second source.
  const hosts = new Set(naming.map(({ url }) => hostOf(url)).filter((host) => host !== ''));
  return hosts.size > 1 ? 'two_sources' : 'stated';
}
