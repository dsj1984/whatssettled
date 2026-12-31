import type { Job } from '@whatssettled/core/jobs';
import { type AgentSetup, answerAgent, type Caller } from './agent.ts';
import type { Draft } from './desk/answers.ts';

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

export const EXPLAIN_JOB: Extract<Job, { kind: 'explain' }> = {
  ...shared,
  id: 'explain-P4-0a1b2c3d',
  kind: 'explain',
  problem: 'P4',
  title: 'Odd perfect numbers',
  question: null,
  based_on: ['S4.v1'],
  source: { name: 'A list', url: 'https://list.example/odd' },
  wording: 'Statement S4: The question\nIs there an odd perfect number?',
  parts: [],
  exact: false,
  health: false,
  about: 'question',
};

export const SAMPLE_ENTRY = {
  title: 'Sum of two odd numbers',
  statement: 'Is the sum of two odd integers always even?',
  lean: 'theorem main (a b : ℤ) (ha : Odd a) (hb : Odd b) : Even (a + b)',
  ref: null,
  license: 'CC0',
  solution: { polarity: 'proof' },
};

/** An explanation that keeps every rule, and the one page that it rests on. */
export const SAMPLE_DRAFT: Draft = {
  result: 'draft',
  body: {
    one_line: {
      text: 'Is there an odd number that equals the sum of its smaller divisors?',
      cites: ['question'],
    },
    what_is_asked: [
      {
        text: 'Take the number 6. It can be divided by 1, 2 and 3, and those three add up to 6 again. The Greeks called such a number perfect. The next one is 28, because 1, 2, 4, 7 and 14 add up to 28.',
        cites: ['s1'],
      },
      {
        text: 'Both of these numbers are even. The question asks for an odd one. It must be a whole number that ends in 1, 3, 5, 7 or 9. All its smaller divisors together must give the number itself.',
        cites: ['question', 's1'],
      },
    ],
    why_it_matters: [
      {
        text: 'Euclid found a rule that makes even perfect numbers. In the 1700s, Leonhard Euler showed that this rule gives every even one. An answer for odd numbers would complete the picture. It would also show how adding and dividing are tied together in whole numbers, which is a theme all through the study of numbers.',
        cites: ['s1'],
      },
    ],
    real_world: {
      kind: 'none_known',
      text: [
        {
          text: 'People study perfect numbers to learn how whole numbers are built. The search has led to new ways to split large numbers into their factors by computer. An odd perfect number would be a new kind of number to study.',
          cites: ['s1'],
        },
      ],
    },
    parts: [],
    terms: [{ term: 'divisor', meaning: 'A whole number that divides another with nothing left.' }],
  },
  sources: [
    {
      id: 's1',
      title: 'Perfect number',
      url: 'https://numbers.example/perfect',
      quote: 'Euler proved that the rule of Euclid gives all even perfect numbers.',
    },
  ],
};
export const SAMPLE_SOURCE = `<html><body><p>${'About numbers. '.repeat(50)}</p><p>Euler proved that the rule of Euclid gives all even perfect numbers.</p></body></html>`;

/** Calls a tool as a connected agent does, and returns what the agent reads. */
export async function callTool(
  setup: AgentSetup,
  caller: Caller,
  name: 'next_jobs' | 'send_answers',
  args: object,
): Promise<string> {
  const request = new Request('https://my.example.com/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  const reply = await answerAgent(request, setup, caller);
  const { result } = (await reply.json()) as { result: { content: [{ text: string }] } };
  return result.content[0].text;
}
