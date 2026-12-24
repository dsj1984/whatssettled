import { getDataset } from '../../lib/dataset.ts';
import { problemPaths } from '../../lib/problem-paths.ts';

/** Read by the Worker to redirect short and old addresses. */
export async function GET(): Promise<Response> {
  return Response.json(problemPaths((await getDataset()).problems));
}
