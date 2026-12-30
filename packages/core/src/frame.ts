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

/** In the last line of the footer. Their addresses are also in the sign-in forms at Google and GitHub. */
export const POLICIES = [
  { text: 'Privacy policy', path: '/privacy' },
  { text: 'Terms', path: '/terms' },
] as const;

export interface FooterGroup {
  title: string;
  links: readonly { text: string; href: string }[];
}

/** `site` and `portal` are empty on the site itself, so that its own links are short. */
export function footerGroups(at: { site: string; portal: string; page: string }): FooterGroup[] {
  return [
    {
      title: 'Explore',
      links: [
        { text: 'All problems', href: `${at.site}/browse` },
        { text: 'Recent changes', href: `${at.site}/changes` },
        { text: 'Sources', href: `${at.site}/sources` },
        { text: 'API and data', href: `${at.site}/api` },
      ],
    },
    {
      title: 'Take part',
      links: [
        { text: 'My Portal', href: `${at.portal}/` },
        { text: 'Jobs for your AI', href: `${at.portal}/jobs` },
        { text: 'Donate', href: `${at.site}/donate` },
      ],
    },
    {
      title: 'About',
      links: [
        { text: 'How it works', href: `${at.site}/about` },
        { text: 'Corrections', href: `${at.site}/about/corrections` },
        { text: 'Report an error', href: reportAbout(at.page) },
        { text: 'Send an email', href: emailAbout(at.page) },
      ],
    },
  ];
}
