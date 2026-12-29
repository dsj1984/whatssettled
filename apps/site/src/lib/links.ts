import { emailAbout, reportAbout, SITE_ORIGIN } from '@whatssettled/core';

export { CONTACT_EMAIL, PORTAL_URL, REPOSITORY } from '@whatssettled/core';

/** The Stripe payment link, where a reader picks an amount. */
export const DONATE_URL = 'https://donate.stripe.com/fZudR90oI63d1ggeu8cbC00';

/**
 * Public by design: it names our site to Cloudflare Web Analytics, and is in every
 * page. From the dashboard, under Web Analytics.
 */
export const ANALYTICS_TOKEN = '6fd2218de1804a889a2cc955eeca4de6';

export const reportEmail = (path: string) => emailAbout(SITE_ORIGIN + path);
export const reportUrl = (path: string) => reportAbout(SITE_ORIGIN + path);
