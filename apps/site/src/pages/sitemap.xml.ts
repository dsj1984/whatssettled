import { problemPath, SITE_ORIGIN } from '@whatssettled/core';
import { activeProblems, fieldGroups, statusGroups, withGroups } from '../lib/lists.ts';
import { siteIndex } from '../lib/site-data.ts';

export const GET = () => {
  const index = siteIndex();
  const paths = [
    '/',
    '/browse',
    '/disagreements',
    '/how-it-works',
    '/how-it-works/corrections',
    '/sources',
    '/api',
    '/about',
    '/donate',
    ...[...fieldGroups(index), ...statusGroups(index), ...withGroups(index)].map(
      (group) => `/browse/${group.path}`,
    ),
    ...activeProblems(index).map(problemPath),
  ];
  // Every path is made of our own slugs and IDs, so none needs escaping.
  const urls = paths.map((path) => `<url><loc>${SITE_ORIGIN}${path}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
