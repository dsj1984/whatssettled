import { expect, it } from 'vitest';
import { isShown, volunteerAnswerSchema } from './volunteer-answers.ts';

const shared = { job: 'j', problem: 'P1', answers: 2, decided_at: '2026-12-29T00:00:00Z' };
const year = {
  ...shared,
  kind: 'year',
  year: 1994,
  year_published: 1995,
  source_url: 'https://a.example/1',
  is_quote_found: true,
};
const news = {
  ...shared,
  kind: 'news',
  found: true,
  date: '2026-12',
  source_url: 'https://a.example/1',
  is_quote_found: true,
};

it.each([
  ['a comparison', { ...shared, kind: 'claim', verdict: 'no' }, true],
  ['one of two people', { ...shared, kind: 'claim', verdict: 'no', people: 2 }, true],
  ['one of one person', { ...shared, kind: 'claim', verdict: 'no', people: 1 }, false],
  ['a year', year, true],
  ['a year without its quote', { ...year, is_quote_found: false }, false],
  ['no single year', { ...year, year: null }, false],
  ['a find', news, true],
  ['a find without its quote', { ...news, is_quote_found: false }, false],
  ['nothing new', { ...shared, kind: 'news', found: false }, false],
])('shows %s: %#', (_, answer, shown) => {
  expect(isShown(volunteerAnswerSchema.parse(answer))).toBe(shown);
});

it('takes no address that is not a web page', () => {
  expect(volunteerAnswerSchema.safeParse({ ...year, source_url: 'javascript:1' }).success).toBe(
    false,
  );
});
