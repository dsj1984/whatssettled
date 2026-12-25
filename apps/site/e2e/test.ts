import { test as base } from '@playwright/test';

/** Half an hour after the sample data was made. Two days later, every page says that it is late. */
const NOW = '2026-12-23T21:00:00Z';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.setFixedTime(NOW);
    await use(page);
  },
});
