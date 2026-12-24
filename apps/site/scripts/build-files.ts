import { buildApi } from './build-api.ts';
import { buildCatalog } from './build-catalog.ts';
import { buildPages } from './build-pages.ts';
import { buildSocial } from './build-social.ts';
import { checkDist } from './check-dist.ts';

// Everything after `astro build`, in one process, because reading a large
// dataset takes longer than most of the steps.
for (const step of [buildCatalog, buildPages, buildApi, buildSocial, checkDist]) {
  const started = performance.now();
  await step();
  console.log(`  ${step.name} took ${((performance.now() - started) / 1000).toFixed(1)} s`);
}
