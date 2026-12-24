import { type Dataset, emptyDataset } from '@whatssettled/core';
import { loadDataset } from '@whatssettled/db';

let loaded: Promise<Dataset> | undefined;

/**
 * The records this build shows, read once. `SITE_DATABASE` is the absolute path
 * of the file made by `pnpm build:db`. Without it the site is built empty.
 */
export function getDataset(): Promise<Dataset> {
  const path = process.env.SITE_DATABASE;
  loaded ??= path ? loadDataset(path) : Promise.resolve(emptyDataset());
  return loaded;
}
