import { createApp } from 'astro/app/entrypoint';
import type { SiteInfo } from '../lib/site-info.ts';
import type { ProblemView } from './stored.ts';

// The part of the Worker that Astro builds: the server entry point of the
// adapter in astro.config.ts. It is written to dist/server/entry.mjs.

export type RenderProblem = (
  request: Request,
  locals: { view: ProblemView; info: SiteInfo },
) => Promise<Response>;

const app = createApp();
const routeData = app.match(new Request('https://site.invalid/on-demand/problem'));

export const renderProblem: RenderProblem = (request, locals) =>
  app.render(request, { locals, ...(routeData && { routeData }) });
