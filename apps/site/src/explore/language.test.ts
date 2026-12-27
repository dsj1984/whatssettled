import { describe, expect, it } from 'vitest';
import { isSkipped } from './files.ts';
import { stemOf, subjectOf, termsOf } from './language.ts';

const terms = (query: string) => termsOf(query.split(' '), isSkipped);

describe('forms of a word', () => {
  it.each([
    ['deciphered', 'decipherment'],
    ['recovery', 'recovering'],
    ['homeopathic', 'homoeopathy'],
    ['predict', 'prediction'],
    ['depletion', 'deplete'],
    ['colour', 'colors'],
    ['pose', 'posing'],
    ['stopped', 'stop'],
    ['primes', 'prime'],
  ])('%s and %s are one', (a, b) => {
    expect(stemOf(a)).toBe(stemOf(b));
  });

  it.each([
    ['organ', 'orange'],
    ['desi', 'design'],
    ['mass', 'mast'],
    ['g2', 'g3'],
  ])('%s and %s are not', (a, b) => {
    expect(stemOf(a)).not.toBe(stemOf(b));
  });
});

describe('what a search asks for', () => {
  it('leaves out words that only ask', () => {
    expect(terms('why do we sleep').map(({ text }) => text)).toEqual(['sleep']);
  });

  it('knows other words for the same thing, phrases included', () => {
    const [virus] = terms('human papillomavirus');
    expect(virus?.text).toBe('human papillomavirus');
    expect(virus?.ways.map(({ words }) => words)).toContainEqual(['hpv']);
  });

  it('finds letters and digits that a page writes apart', () => {
    expect(terms('lk99')[0]?.ways.map(({ words }) => words)).toEqual([['lk99'], ['lk', '99']]);
  });

  it('does not insist on words about the kind of answer, unless there are no others', () => {
    expect(terms('homeopathy efficacy').map(({ isVague }) => isVague)).toEqual([false, true]);
    expect(terms('proof theory').map(({ isVague }) => isVague)).toEqual([false, false]);
  });
});

it('takes the subject out of a question', () => {
  const subject = (query: string) => subjectOf(query.split(' '), isSkipped);
  expect(subject('why does long covid happen')).toBe('long covid');
  expect(subject('what is the origin of life')).toBe('origin of life');
  expect(subject('why is it')).toBe('');
});
