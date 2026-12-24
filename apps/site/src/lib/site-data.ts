import { existsSync } from 'node:fs';
import { loadDataset } from '@whatssettled/db';
import { buildSample, SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset, type SiteIndex } from './dataset.ts';

/**
 * `SITE_DATABASE` is the absolute path of the file made by `pnpm build:db`.
 * Without it, or until that file holds a problem, the pages show a sample: seven
 * real problems read by hand, with a banner that says so and a request not to be
 * indexed. `SITE_FIXTURE=states` adds invented problems to the sample, so tests
 * reach every kind of page.
 */
function loadSample(): SiteIndex {
  const dataset = process.env.SITE_FIXTURE === 'states' ? buildStates() : buildSample();
  return indexDataset(dataset, { asOf: SAMPLE_AS_OF, sample: true });
}

async function load(): Promise<SiteIndex> {
  const path = process.env.SITE_DATABASE;
  if (!path) return loadSample();
  if (!existsSync(path)) throw new Error(`SITE_DATABASE names a missing file: ${path}`);
  const dataset = await loadDataset(path);
  if (dataset.problems.length === 0) return loadSample();
  const finished = dataset.runs.flatMap((run) => run.finished_at ?? []).toSorted();
  const asOf = finished.at(-1);
  if (!asOf) throw new Error('The database holds no finished run, so its data has no date.');
  return indexDataset(dataset, { asOf, sample: false });
}

const index = await load();

export function siteIndex(): SiteIndex {
  return index;
}
