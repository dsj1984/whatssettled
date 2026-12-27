import { defineMiddleware } from 'astro:middleware';
import { openInNewTabs } from './lib/new-tabs.ts';

/** Runs for every page, built to a file or rendered by the Worker. */
export const onRequest = defineMiddleware(async (_, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.startsWith('text/html')) return response;
  return new Response(openInNewTabs(await response.text()), response);
});
