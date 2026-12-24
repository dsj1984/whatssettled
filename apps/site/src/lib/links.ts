export const REPOSITORY = 'https://github.com/dsj1984/whatssettled';

/** For readers without a GitHub account. */
export const CONTACT_EMAIL = 'dan@areacodetechnologies.com';

/**
 * Public by design: it names our site to Cloudflare Web Analytics, and is in every
 * page. From the dashboard, under Web Analytics.
 */
export const ANALYTICS_TOKEN = 'TOKEN_NEEDED_BEFORE_LAUNCH';

/** Opens the error form with the page filled in. */
export function reportUrl(path: string): string {
  const url = new URL(`${REPOSITORY}/issues/new`);
  url.searchParams.set('template', 'error-report.yml');
  url.searchParams.set('page', `https://whatssettled.com${path}`);
  return url.href;
}
