import type { AgentJob } from '@whatssettled/core/at-work';
import { expect, it } from 'vitest';
import { countOf, dotsFor, linesOf } from './at-work.ts';

const job: AgentJob = {
  kind: 'explain',
  is_review: false,
  problem: 'P1',
  question: 'Why?',
  field: 'physics',
};
const work = { agents: 1, fields: {}, jobs: [job], last: { ...job, problem: 'P2' } };

it('says what agents do, and what they did last when none has a job', () => {
  expect(linesOf(work)).toEqual([{ verb: 'Explaining', job }]);
  const review = { ...job, is_review: true };
  expect(linesOf({ ...work, jobs: [review] })[0]?.verb).toBe('Checking an explanation of');
  expect(linesOf({ ...work, jobs: [] })).toEqual([
    { verb: 'Last finished:', job: work.last, isOver: true },
  ]);
  expect(linesOf({ ...work, jobs: [], last: null })).toEqual([]);
});

it('reads well at one and thousands', () => {
  expect([1, 2048].map(countOf)).toEqual(['1 agent at work', '2,048 agents at work']);
});

it('draws a dot for each agent, then only a few more', () => {
  expect([0, 1, 3, 4, 100, 5000].map(dotsFor)).toEqual([0, 1, 3, 4, 13, 24]);
});
