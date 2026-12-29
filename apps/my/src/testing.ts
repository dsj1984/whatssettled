import type { Job } from '@whatssettled/core/jobs';

// Stand-ins for the web, for unit tests and for the browser tests.

const shared = { fields: ['mathematics'] };
export const SAMPLE_JOBS: Job[] = [
  {
    ...shared,
    id: 'claim-P1',
    kind: 'claim',
    problem: 'P1',
    title: 'Sum of two odd numbers',
    question: 'Is the sum of two odd numbers always even?',
    entry: 'odd-sum',
  },
  {
    ...shared,
    id: 'year-P2',
    kind: 'year',
    problem: 'P2',
    title: 'The four color theorem',
    question: 'Are four colors enough for every map?',
  },
  {
    ...shared,
    id: 'news-P3-2026-12',
    kind: 'news',
    problem: 'P3',
    title: 'Twin primes <script>',
    question: 'Are there infinitely many twin primes?',
    since: '2026-11-29',
  },
];

export const SAMPLE_ENTRY = {
  title: 'Sum of two odd numbers',
  statement: 'Is the sum of two odd integers always even?',
  lean: 'theorem main (a b : ℤ) (ha : Odd a) (hb : Odd b) : Even (a + b)',
  ref: null,
  license: 'CC0',
  solution: { polarity: 'proof' },
};
