import { test as base } from '@playwright/test';
import type { AgentJob, AtWork } from '@whatssettled/core/at-work';

/** Half an hour after the sample data was made. Two days later, every page says that it is late. */
const NOW = '2026-12-23T21:00:00Z';

const job = (problem: string, question: string): AgentJob => ({
  kind: 'explain',
  is_review: false,
  problem,
  question,
  field: 'mathematics',
});
export const AT_WORK: AtWork = {
  agents: 3,
  fields: { mathematics: 1, psychology: 2 },
  jobs: [
    job('P7', 'Can counting remainders tell you how plentiful the solutions to y² = x³ − 36x are?'),
    job('P941', 'Does a smile make you happy?'),
  ],
  last: job('P900', 'Is every even number a sum of two primes?'),
};

export const test = base.extend<{ hasPortal: boolean }>({
  /** A stand-in for the portal. Chromium fetches no page ahead while requests are caught for it. */
  hasPortal: [true, { option: true }],
  page: async ({ page, hasPortal }, use) => {
    await page.clock.setFixedTime(NOW);
    // The portal is another site, which these tests must not depend on.
    if (hasPortal)
      await page.route('https://my.whatssettled.com/now.json', (route) =>
        route.fulfill({ json: AT_WORK, headers: { 'Access-Control-Allow-Origin': '*' } }),
      );
    await use(page);
  },
});
