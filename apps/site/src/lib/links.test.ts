import { expect, it } from 'vitest';
import { ANALYTICS_TOKEN, reportUrl } from './links.ts';

it('has the token that Cloudflare Web Analytics gave the site', () => {
  expect(ANALYTICS_TOKEN).toMatch(/^[0-9a-f]{32}$/);
});

it('opens the error form with the page filled in', () => {
  const url = new URL(reportUrl('/p/P7'));
  expect(url.searchParams.get('template')).toBe('error-report.yml');
  expect(url.searchParams.get('page')).toBe('https://whatssettled.com/p/P7');
});
