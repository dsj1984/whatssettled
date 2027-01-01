// The parts of the footer, and the addresses in it, which whatssettled.com and
// my.whatssettled.com share. `apps/my/public/frame.css` has the look of both frames.
export const REPOSITORY = 'https://github.com/dsj1984/whatssettled';

/** For readers without a GitHub account. */
export const CONTACT_EMAIL = 'dan@whatssettled.com';

/** Where volunteers sign in, `apps/my`. */
export const PORTAL_URL = 'https://my.whatssettled.com';

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** Opens an email that names the page, for the same thing without an account. */
export function emailAbout(page: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Error on ${page}`)}`;
}

/** Opens the error form with the page filled in. */
export function reportAbout(page: string): string {
  const url = new URL(`${REPOSITORY}/issues/new`);
  url.searchParams.set('template', 'error-report.yml');
  url.searchParams.set('page', page);
  return url.href;
}

/** Their addresses are also in the sign-in forms at Google and GitHub. */
export const POLICIES = [
  { text: 'Privacy', path: '/privacy' },
  { text: 'Terms', path: '/terms' },
] as const;

/**
 * What the menu of the main site does not have. `site` is empty on the main site itself, so
 * that its own links are short.
 */
export function footerLinks(at: { site: string; page: string }): { text: string; href: string }[] {
  return [
    { text: 'Sources', href: `${at.site}/sources` },
    { text: 'API and data', href: `${at.site}/api` },
    { text: 'Report an error', href: reportAbout(at.page) },
    { text: 'Contact', href: `mailto:${CONTACT_EMAIL}` },
    ...POLICIES.map(({ text, path }) => ({ text, href: at.site + path })),
  ];
}
