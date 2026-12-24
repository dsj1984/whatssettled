import { problemPaths } from '../../lib/problem-paths.ts';
import { siteIndex } from '../../lib/site-data.ts';

/** Read by the Worker to redirect short and old addresses. */
export function GET(): Response {
  return Response.json(problemPaths(siteIndex().data.problems));
}
