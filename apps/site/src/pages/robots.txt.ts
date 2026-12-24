import { SITE_ORIGIN } from '@whatssettled/core';

export const GET = () =>
  new Response(
    `User-agent: *\nAllow: /\nDisallow: /search\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
  );
