import { expect, it } from 'vitest';
import type { Listed } from './listed.ts';
import { tellAnswer } from './listed-answer.ts';

function page(facts: Record<string, string>, word = 'Solved', status = 'settled'): Listed {
  return {
    status,
    headline: 'Settled, according to a list.',
    says: null,
    abstract: [],
    isQuestion: false,
    lines: [
      {
        who: 'A',
        through: null,
        url: '',
        mark: 'listed',
        says: 'Solved',
        word,
        isQuote: true,
        when: '2014',
      },
    ],
    answers: [],
    facts: Object.entries(facts).map(([name, value]) => ({ name, value })),
    topic: null,
    papers: [],
    reading: { text: '', anchor: '', link: '', words: '', isQuote: true },
  };
}

it('takes a fact that is the answer out of the details, whatever the source', () => {
  expect(tellAnswer(page({ 'The answer': 'No', Year: '1539' }), 'any')).toEqual({
    answer: { label: null, text: 'No', isQuote: false },
    facts: [{ name: 'Year', value: '1539' }],
  });
});

it('quotes the cause of an accident in full, or in short when that is too long', () => {
  const told = (cause: string) =>
    tellAnswer(page({ 'In its words': cause }, 'a broken rail'), 'accident-investigations');
  expect(told('The cause was a broken rail.')).toEqual({
    answer: { label: null, text: 'The cause was a broken rail.', isQuote: true },
    facts: [],
  });
  const long = told('x'.repeat(501));
  expect(long.answer).toEqual({ label: null, text: 'a broken rail', isQuote: true });
  expect(long.facts).toHaveLength(1);
});

it('names a fact that does not answer by itself, and writes its day in words', () => {
  const { answer } = tellAnswer(page({ 'Impact ruled out': '2015-09-19' }), 'nasa-sentry');
  expect(answer).toEqual({ label: 'Impact ruled out', text: 'Sep 19, 2015', isQuote: false });
});

it('leaves a link in the details', () => {
  const linked = page({ 'The answer': 'github.com' });
  linked.facts = linked.facts.map((fact) => ({ ...fact, url: 'https://github.com/' }));
  expect(tellAnswer(linked, 'vibemathed')).toEqual({ answer: null, facts: linked.facts });
});

it('says nothing where the source gives no answer', () => {
  const none = [
    tellAnswer(page({}, 'Solved'), 'topp'),
    tellAnswer(page({}, '1st Place: A team'), 'engineering-answers'),
    tellAnswer(page({}, 'a storm', 'open'), 'power-failures'),
  ];
  expect(none.map(({ answer }) => answer)).toEqual([null, null, null]);
});
