import type { APIRoute, GetStaticPaths } from 'astro';
import { type Feed, feeds, feedXml } from '../../../lib/feeds.ts';
import { siteIndex } from '../../../lib/site-data.ts';

export const getStaticPaths = (() =>
  feeds(siteIndex()).map((feed) => ({
    params: { slug: feed.slug },
    props: { feed },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ feed: Feed }> = ({ props }) =>
  new Response(feedXml(siteIndex(), props.feed), {
    headers: { 'Content-Type': 'application/atom+xml' },
  });
