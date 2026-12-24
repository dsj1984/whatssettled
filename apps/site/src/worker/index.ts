import { renderProblem } from '../../dist/server/entry.mjs';
import { createWorker } from './worker.ts';

// What Cloudflare runs. `astro build` has to come first, because it makes the import above.
export default createWorker(renderProblem);
