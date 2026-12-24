import { SITE_ORIGIN } from '@whatssettled/core';
import { siteIndex } from '../lib/site-data.ts';
import { sitemapParts } from '../lib/sitemap.ts';

/** Names the parts, because one sitemap may hold no more than 50,000 addresses. */
export const GET = () => {
  const parts = sitemapParts(siteIndex())
    .map((_, i) => `<sitemap><loc>${SITE_ORIGIN}/sitemap/${i + 1}.xml</loc></sitemap>`)
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${parts}\n</sitemapindex>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
