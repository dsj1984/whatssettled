import { type FactsInput, factsSchema } from '@whatssettled/adapter-kit';
import { describe, expect, it } from 'vitest';
import type { Entry } from './entries.ts';
import { mentionsAny } from './mentions.ts';

const isListed = mentionsAny([
  {
    id: 'P1',
    title: 'The Berge–Fulkerson conjecture',
    aliases: [{ alias: 'Chinese remainder theorem', kind: 'name' }],
  },
  {
    id: 'P2',
    title: 'Something else',
    aliases: [
      { alias: 'Arxiv.2605.02731.dean_conjecture', kind: 'lean_name' },
      { alias: 'Mathoverflow34145.rectangles', kind: 'lean_name' },
    ],
  },
]);

function entry(key: string, title: string, body: string | null = null): Entry {
  const facts: FactsInput = {
    page: { key, title, subfields: ['msc:05'] },
    statements: [
      {
        key: 'it',
        role: 'main',
        label: 'It',
        kind: 'natural',
        language: 'en',
        body,
        identity_text: title,
        lean_name: null,
        context_json: {},
        license_spdx: null,
      },
    ],
  };
  return { facts: factsSchema.parse(facts) } as Entry;
}

describe('a question about a problem that has a page', () => {
  it.each([
    ['names it', entry('mathoverflow:1', 'A simple case of the Berge-Fulkerson conjecture')],
    ['has its title', entry('mathoverflow:1', 'Chinese Remainder Theorem')],
    ['has a Lean file for the paper', entry('arxiv-problem:2605.02731', 'Anything')],
    ['has a Lean file for the question', entry('mathoverflow:34145', 'Anything')],
    [
      'names it in its wording',
      entry(
        'arxiv-problem:1',
        'Cubic graphs',
        'It is open whether the Berge-Fulkerson conjecture holds.',
      ),
    ],
  ])('is found when it %s', (_, question) => {
    expect(isListed(question)).toBe(true);
  });

  it('is not found by a number or a title that is only alike', () => {
    expect(isListed(entry('mathoverflow:3414', 'Do cubic graphs have six matchings?'))).toBe(false);
    expect(isListed(entry('arxiv-problem:2605.0273', 'Matchings'))).toBe(false);
  });
});
