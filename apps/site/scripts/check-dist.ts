import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Fails the build on what would only show up after a deploy: too many files,
// links and pictures that lead nowhere, and scripts the security policy blocks.

/** Cloudflare's free plan takes 20,000 files. See ADR 0002. */
const MAX_FILES = 18_000;

/** Answered by the Worker from the bucket of downloads, so there is no file to find. */
const DOWNLOADS = '/downloads/latest/';

/** Every way a request can name the file, with `html_handling: auto-trailing-slash`. */
export function addresses(file: string): string[] {
  const path = `/${file}`;
  if (path.endsWith('/index.html')) return [path.slice(0, -'index.html'.length)];
  if (path.endsWith('.html')) return [path.slice(0, -'.html'.length)];
  return [path];
}

export function problemsIn(page: string, html: string, known: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const [, link = ''] of html.matchAll(/\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    const { pathname } = new URL(link.replaceAll('&amp;', '&'), 'https://site.invalid');
    if (pathname.startsWith(DOWNLOADS)) continue;
    if (!known.has(decodeURIComponent(pathname))) problems.push(`${page} links to ${link}`);
  }
  // The picture is named by its full address, so the check above does not see it.
  for (const [, image = ''] of html.matchAll(/<meta property="og:image" content="([^"]*)"/g)) {
    if (!known.has(new URL(image).pathname)) problems.push(`${page} has no picture at ${image}`);
  }
  for (const [tag, attributes = ''] of html.matchAll(/<script\b([^>]*)>/gi)) {
    const isData = /\stype="application\/(?:ld\+)?json"/.test(attributes);
    if (!isData && !/\ssrc=/.test(attributes))
      problems.push(`${page} has an inline script: ${tag}`);
  }
  return problems;
}

async function main(): Promise<void> {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'));
  const known = new Set(files.flatMap(addresses));

  const problems: string[] = [];
  if (files.length > MAX_FILES) {
    problems.push(`${files.length} files, and the limit is ${MAX_FILES}`);
  }
  for (const file of files.filter((name) => name.endsWith('.html'))) {
    problems.push(...problemsIn(file, await readFile(join(dist, file), 'utf8'), known));
  }
  if (problems.length > 0) {
    console.error(problems.slice(0, 50).join('\n'));
    console.error(`${problems.length} problems in the built site`);
    process.exit(1);
  }
  console.log(`The built site is sound: ${files.length} files`);
}

if (import.meta.main) await main();
