import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { problemPath, SITE_ORIGIN } from '@whatssettled/core';
import { activeProblems } from '../src/lib/lists.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { siteInfo } from '../src/lib/site-info.ts';
import { problemsAsFiles, problemView } from '../src/problem-pages/build.ts';
import type { RenderProblem } from '../src/problem-pages/render.ts';
import type { ProblemView } from '../src/problem-pages/stored.ts';
import { CLIENT } from './dist.ts';

// Fails the build on what would only show up after a deploy: too many files,
// links and pictures that lead nowhere, and scripts the security policy blocks.

/** Cloudflare's free plan takes 20,000 files. See ADR 0015. */
const MAX_FILES = 19_000;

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

/** Dollar signs mark formulas in every text that is written for readers. */
function hasFormula({ page }: ProblemView): boolean {
  const { explanation, question, statements } = page;
  const words = statements.map(({ plain, formal }) => [plain, formal.map((f) => f.inWords)]);
  return JSON.stringify([explanation, question, words]).includes('$');
}

/** Pages from the Worker that are looked at, besides every one with a formula. */
const RENDERED = 1000;

/**
 * Renders pages that have no file, as the Worker will. Every page with a formula
 * is among them, because a formula that cannot be drawn has to fail here.
 */
async function* renderedPages(): AsyncGenerator<[page: string, html: string]> {
  const server = new URL('../dist/server/entry.mjs', import.meta.url).href;
  const { renderProblem } = (await import(server)) as { renderProblem: RenderProblem };
  const index = siteIndex();
  const asFile = new Set(problemsAsFiles(index));
  const others = activeProblems(index).filter((problem) => !asFile.has(problem));
  const step = Math.max(1, Math.floor(others.length / RENDERED));
  for (const [i, problem] of others.entries()) {
    const view = problemView(index, problem);
    if (i % step !== 0 && !hasFormula(view)) continue;
    const path = problemPath(problem);
    const response = await renderProblem(new Request(`${SITE_ORIGIN}${path}`), {
      view,
      info: siteInfo(index),
    });
    if (response.status !== 200) throw new Error(`${path} cannot be rendered`);
    yield [path, await response.text()];
  }
}

export async function checkDist(): Promise<void> {
  const entries = await readdir(CLIENT, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(CLIENT, join(entry.parentPath, entry.name)).split(sep).join('/'));
  // A problem without a file is answered by the Worker.
  const known = new Set([
    ...files.flatMap(addresses),
    ...activeProblems(siteIndex()).map(problemPath),
  ]);

  const problems: string[] = [];
  if (files.length > MAX_FILES) {
    problems.push(`${files.length} files, and the limit is ${MAX_FILES}`);
  }
  for (const file of files.filter((name) => name.endsWith('.html'))) {
    problems.push(...problemsIn(file, await readFile(join(CLIENT, file), 'utf8'), known));
  }
  let rendered = 0;
  for await (const [page, html] of renderedPages()) {
    problems.push(...problemsIn(page, html, known));
    rendered += 1;
  }
  if (problems.length > 0) {
    const shown = problems.slice(0, 50).join('\n');
    throw new Error(`${problems.length} problems in the built site:\n${shown}`);
  }
  console.log(`The built site is sound: ${files.length} files, and ${rendered} pages rendered`);
}
