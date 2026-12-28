import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildHealth } from '../src/admin/build.ts';
import { CATALOG, type CatalogMeta } from '../src/explore/files.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { CLIENT, writeFiles } from './dist.ts';

/** The record of page health for /admin. Runs after the catalog, whose order it follows. */
export async function buildAdmin(): Promise<void> {
  const { base } = JSON.parse(await readFile(join(CLIENT, CATALOG), 'utf8')) as CatalogMeta;
  console.log(`The admin page has ${await writeFiles(buildHealth(siteIndex(), base))} files`);
}
