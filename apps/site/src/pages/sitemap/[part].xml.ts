import { SITE_ORIGIN } from '@whatssettled/core';
import type { APIRoute, GetStaticPaths } from 'astro';
import { siteIndex } from '../../lib/site-data.ts';
import { sitemapParts } from '../../lib/sitemap.ts';

export const getStaticPaths = (() =>
  sitemapParts(siteIndex()).map((paths, i) => ({
    params: { part: String(i + 1) },
    props: { paths },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ paths: string[] }> = ({ props }) => {
  // Every path is made of our own slugs and IDs, so none needs escaping.
  const urls = props.paths.map((path) => `<url><loc>${SITE_ORIGIN}${path}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
