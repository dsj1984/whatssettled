import { expect, it } from 'vitest';
import { ANALYTICS_TOKEN, DONATE_URL, reportUrl } from './links.ts';

it('has the token that Cloudflare Web Analytics gave the site', () => {
  expect(ANALYTICS_TOKEN).toMatch(/^[0-9a-f]{32}$/);
});

it('sends donations to a live Stripe payment link', () => {
  // Test links start with test_ and take no money.
  expect(DONATE_URL).toMatch(/^https:\/\/(buy|donate)\.stripe\.com\/(?!test_)\w+$/);
});

it('opens the error form with the page filled in', () => {
  const url = new URL(reportUrl('/p/P7'));
  expect(url.searchParams.get('template')).toBe('error-report.yml');
  expect(url.searchParams.get('page')).toBe('https://whatssettled.com/p/P7');
});
