import { expect, it } from 'vitest';
import { volunteerAnswers } from './fetch-volunteers.ts';

const file = (count: number) => ({
  license: 'CC BY 4.0',
  results: Array.from({ length: count }, (_, n) => ({
    job: `claim-e${n}`,
    problem: `P${n + 1}`,
    kind: 'claim' as const,
    verdict: 'full' as const,
    answers: 2,
    decided_at: '2026-12-29T00:00:00Z',
  })),
});

it.each([
  ['the portal', file(3), file(2), 3],
  ['the last build when the portal is down', null, file(2), 2],
  ['nothing when neither answers', null, null, 0],
  ['the last build when the portal lost most', file(9), file(20), 20],
  ['the portal when a few went away', file(19), file(20), 19],
])('uses %s', async (_, portal, last, count) => {
  const answers = await volunteerAnswers(async (url) => (url.includes('//my.') ? portal : last));
  expect(answers.results).toHaveLength(count);
});
