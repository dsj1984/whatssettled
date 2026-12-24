import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Hex, shortHash } from '@whatssettled/core';
import { siteIndex } from '../src/lib/site-data.ts';
import { buildPageFiles } from '../src/problem-pages/build.ts';
import { writeFiles } from './dist.ts';

/**
 * Changes with anything that decides what a page looks like: the markup, and the
 * names of the styles, scripts and fonts it links to. Those are gone after the
 * next deploy, so a page kept from an earlier build would lose them.
 */
async function rendererHash(): Promise<string> {
  const server = fileURLToPath(new URL('../dist/server', import.meta.url));
  const names = (await readdir(server, { recursive: true })).filter((name) =>
    name.endsWith('.mjs'),
  );
  if (names.length === 0) throw new Error('The renderer is missing. Run astro build first.');
  const hashes = names.sort().map(async (name) => {
    const code = await readFile(join(server, name), 'utf8');
    // Astro makes a new key in each build, for a feature that this site does not use.
    return [name, sha256Hex(code.replace(/"key":"[^"]*"/, ''))];
  });
  return shortHash(JSON.stringify(await Promise.all(hashes)));
}

/** The files that the Worker renders problem pages from. */
export async function buildPages(): Promise<void> {
  const headers = await readFile(new URL('../public/_headers', import.meta.url), 'utf8');
  const files = buildPageFiles(siteIndex(), await rendererHash(), headers);
  console.log(`The problem pages have ${await writeFiles(files)} files`);
}
