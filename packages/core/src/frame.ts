// The parts of the footer, and the addresses in it, which whatssettled.com and
// my.whatssettled.com share. `apps/my/public/frame.css` has the look of both frames.
export const REPOSITORY = 'https://github.com/dsj1984/whatssettled';

/** On Privacy and Terms only, which say who runs the site (the owner's choice, 2027-01-02). */
export const CONTACT_EMAIL = 'dan@whatssettled.com';

/** Where volunteers sign in, `apps/my`. */
export const PORTAL_URL = 'https://my.whatssettled.com';

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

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

/** What the menu of the main site does not have. About says how to reach us. */
export const FOOTER_LINKS = [
  { text: 'About', path: '/about' },
  { text: 'Sources', path: '/sources' },
  { text: 'API and data', path: '/api' },
  ...POLICIES,
] as const;
