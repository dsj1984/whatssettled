import { traitsOf } from './source-traits.ts';

/** Whether the words on record are those of the source, and may stand in quotation marks. */
export const isQuoted = (source: string): boolean => traitsOf(source)?.words !== 'ours';

/** In quotation marks only when the source says exactly this. */
export const wordsOf = (source: string, words: string): string =>
  isQuoted(source) ? `“${words}”` : words;

/** Whether our sentence is a prediction that a laboratory put to the test. */
export const isPrediction = (source: string): boolean =>
  traitsOf(source)?.sentence === 'prediction';

/** Whether the sentence on its pages is ours, made from a table of the source. */
export const isStatedByUs = (source: string): boolean => traitsOf(source)?.sentence !== undefined;
