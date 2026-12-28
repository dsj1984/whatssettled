import { describe, expect, it } from 'vitest';
import { COLLECTION_TEXTS } from './collection-text.ts';

/** Words that one entry could prove wrong, or that go out of date. */
const RISKY = /\b(?:never been|nobody has ever|currently|today’s record|so far|still unsolved)\b/i;

describe.each(Object.entries(COLLECTION_TEXTS))('the shared text of %s', (_slug, text) => {
  it.each(Object.entries(text))('is short, plain and true of every entry (%s)', (_part, words) => {
    const sentences = words.split(/(?<=[.!?]) /);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.filter((sentence: string) => sentence.split(' ').length > 30)).toEqual([]);
    expect(words.split(' ').length).toBeLessThanOrEqual(80);
    expect(words).not.toMatch(RISKY);
    expect(words).not.toMatch(/[—–'"]/);
  });
});
