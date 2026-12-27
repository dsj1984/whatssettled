import { expect, it } from 'vitest';
import type { HeadlineInput } from './headline.ts';
import { interpretiveHeadline } from './interpretive-headline.ts';

const headline = (words: readonly string[], ofList: readonly string[] = []) => {
  const input: HeadlineInput = {
    claims: [],
    has_partial_claim: false,
    settled_by: [],
    claimed_by: [],
    stated_open_by: [],
    listed_open: false,
    found: null,
    unread: false,
    dissent: [],
    listed: [
      ...words.map((word, i) => ({ name: `Scholar ${i}`, value: 'argued', word, by_list: false })),
      ...ofList.map((word) => ({ name: 'A list', value: 'argued', word, by_list: true })),
    ],
  };
  const { rule, text } = interpretiveHeadline(input);
  return `${rule}: ${text}`;
};

it.each([
  [
    'I1: 2 sources differ. They put its start from 2700 BC to 2670 BC, and its end from 2200 BC to 2130 BC.',
    ['2700 BC to 2200 BC', '2670 BC to 2130 BC'],
  ],
  [
    'I1: 3 sources differ. They put its end from 2200 BC to 2130 BC.',
    ['2700 BC to 2200 BC', '2700 BC to 2130 BC', '2698 BC to 2200 BC'],
  ],
  [
    'I2: 2 sources give the same dates: 2700 BC to 2200 BC.',
    ['2700 BC to 2200 BC', '2700 BC to 2200 BC'],
  ],
  [
    'I2: 2 sources give nearly the same dates, such as 2700 BC to 2200 BC.',
    ['2700 BC to 2200 BC', '2698 BC to 2200 BC'],
  ],
  ['I3: One source dates this: 27 BC to AD 14.', ['27 BC to AD 14']],
  ['I4: Scholars have views on this.', ['27 BC to AD 14', 'trade, not conquest']],
])('%s', (expected, words) => {
  expect(headline(words)).toBe(expected);
});

it('counts the dates of a list only when no named author gives the same', () => {
  const sharon = '730 BC/700 BC to 475 BC';
  expect(headline([sharon], [sharon])).toMatch(/^I3: One source/);
  expect(headline([sharon], ['750 BC to 450 BC'])).toMatch(/^I1: 2 sources differ/);
});
