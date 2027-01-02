import type { StatementFact } from '@whatssettled/core';
import type { Listed } from './listed.ts';
import { capitalize, formatDate } from './text.ts';

/** What a source answers, for the top of the page. */
export interface ListedAnswer {
  /** Says what the text is, where it does not answer the question by itself. */
  label: string | null;
  text: string;
  /** The words of the source. */
  isQuote: boolean;
}

/** A fact with this name is always the answer. */
const ANSWER = 'The answer';

/** Where a source without such a fact holds its answer. */
type Place =
  | { fact: string; isQuote?: boolean; label?: string }
  /** What it says itself, or our summary of it in one line. */
  | { word: 'quote' | 'summary' };

const PLACES: Readonly<Record<string, Place>> = {
  'accident-investigations': { fact: 'In its words', isQuote: true },
  'uk-accident-reports': { fact: 'In its words', isQuote: true },
  'chemical-accidents': { fact: 'In its words', isQuote: true },
  'forensic-methods': { fact: 'In its words', isQuote: true },
  'settled-debates': { fact: 'What the review says', isQuote: true },
  'culture-answers': { fact: 'What the paper says' },
  'fermi-lat': { fact: 'What it is' },
  'bible-places': { fact: 'Best supported today', label: 'Best supported today' },
  'chemistry-lists': { fact: 'The actual element', label: 'The actual element' },
  'nasa-sentry': { fact: 'Impact ruled out', label: 'Impact ruled out' },
  'power-failures': { word: 'quote' },
  'earth-answers': { word: 'quote' },
  'engineering-answers': { word: 'quote' },
  'band-gaps': { word: 'summary' },
  'deciphered-scripts': { word: 'summary' },
  'england-waters': { word: 'summary' },
  grambank: { word: 'summary' },
  'ics-chart': { word: 'summary' },
  'marine-families': { word: 'summary' },
  'museum-paintings': { word: 'summary' },
  'network-verification': { word: 'summary' },
  psplib: { word: 'summary' },
  'recall-investigations': { word: 'summary' },
  'rediscovered-species': { word: 'summary' },
  'rewild-lost-species': { word: 'summary' },
  'safer-chemicals': { word: 'summary' },
  steinlib: { word: 'summary' },
  'termination-competition': { word: 'summary' },
  'us-waters': { word: 'summary' },
};

/** A longer quote would push the rest of the page away. */
const LONGEST = 500;
/** Who won a contest does not say what the contest showed. */
const PLACING = /^\d(st|nd|rd|th) Place/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

interface Told {
  answer: ListedAnswer | null;
  /** The other facts, because a page tells its answer once. */
  facts: StatementFact[];
}

/**
 * The answer that the data already holds. Only for a settled question, except where a fact
 * says that it is the answer.
 */
export function tellAnswer(listed: Listed, source: string | undefined): Told {
  const { facts, lines, status } = listed;
  const take = (name: string, rest: Omit<ListedAnswer, 'text'>): Told | null => {
    const found = facts.find((fact) => fact.name === name);
    // A link leads to the answer and does not give it.
    if (!found || found.url || found.value.length > LONGEST) return null;
    const { value } = found;
    return {
      answer: {
        ...rest,
        text: DAY.test(value) ? formatDate(value) : rest.isQuote ? value : capitalize(value),
      },
      facts: facts.filter((fact) => fact.name !== name),
    };
  };
  const named = take(ANSWER, { label: null, isQuote: false });
  if (named) return named;
  const none = { answer: null, facts };
  const place = PLACES[source ?? ''];
  if (!place || !['settled', 'partly-settled'].includes(status)) return none;
  if ('fact' in place) {
    const { fact, label = null, isQuote = false } = place;
    const told = take(fact, { label, isQuote });
    if (told || !isQuote) return told ?? none;
  }
  const [line, ...others] = lines;
  if (!line || others.length > 0 || PLACING.test(line.word)) return none;
  const isQuote = !('word' in place) || place.word === 'quote';
  const text = isQuote ? line.word : capitalize(line.word);
  return { answer: { label: null, text, isQuote }, facts };
}
