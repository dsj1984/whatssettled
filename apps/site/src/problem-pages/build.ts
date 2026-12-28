import { type Problem, problemPath, shortHash } from '@whatssettled/core';
import type { SiteIndex } from '../lib/dataset.ts';
import { activeProblems, prizesOf } from '../lib/lists.ts';
import { type PageHealth, pageHealth } from '../lib/page-health.ts';
import { perIndex } from '../lib/per-index.ts';
import { buildProblemPage } from '../lib/problem-page.ts';
import { survivorOf } from '../lib/problem-paths.ts';
import { relatedProblems } from '../lib/related.ts';
import { siteInfo } from '../lib/site-info.ts';
import { buildPacks, packsFor } from '../packs/build.ts';
import { DEFAULT_PREVIEW, problemPreviewPath } from '../social/paths.ts';
import {
  PAGES_META,
  type PagesMeta,
  PROBLEM_PAGES,
  type ProblemView,
  type StoredPage,
} from './stored.ts';

/**
 * Problems whose page is a file, first in the order "Suggested". Files cost
 * nothing to serve and keep working when the Worker does not. The number is
 * fixed, so the number of files does not grow with the number of problems.
 */
const PAGES_AS_FILES = 1000;
/** The sample is small, and tests need both kinds of page. */
const PAGES_AS_FILES_IN_SAMPLE = 8;
/** Problems with a picture of their own. The others share the picture of the site. */
const PICTURES = 3000;

export function problemsAsFiles(index: SiteIndex): Problem[] {
  return activeProblems(index).slice(0, index.sample ? PAGES_AS_FILES_IN_SAMPLE : PAGES_AS_FILES);
}

export function problemsWithPicture(index: SiteIndex): Problem[] {
  return activeProblems(index).slice(0, PICTURES);
}

const pictured = perIndex((index) => new Set(problemsWithPicture(index)));

export function problemView(index: SiteIndex, problem: Problem): ProblemView {
  return {
    page: buildProblemPage(index, problem),
    prizes: prizesOf(index, problem),
    related: relatedProblems(index, problem),
    preview: pictured(index).has(problem) ? problemPreviewPath(problem.id) : DEFAULT_PREVIEW,
  };
}

/** Dollar signs mark formulas in every text that is written for readers. */
function hasFormula({ page }: ProblemView): boolean {
  const { explanation, listed, question, statements } = page;
  const words = statements.map(({ plain, formal }) => [plain, formal.map((f) => f.inWords)]);
  return JSON.stringify([
    explanation,
    question,
    words,
    listed?.says?.text,
    listed?.abstract,
  ]).includes('$');
}

/** What the pages made so far showed. */
const formulas = perIndex(() => new Map<Problem, boolean>());

/** A page that was made before is not made again for this, because all of them take minutes. */
export function pageHasFormula(index: SiteIndex, problem: Problem): boolean {
  return formulas(index).get(problem) ?? hasFormula(problemView(index, problem));
}

const healths = perIndex(() => new Map<Problem, PageHealth>());

/** What /admin records about a page. Kept from when the page was made, for the same reason. */
export function healthOfPage(index: SiteIndex, problem: Problem): PageHealth {
  return (
    healths(index).get(problem) ?? pageHealth(index, problem, buildProblemPage(index, problem))
  );
}

/**
 * A merged problem leads to the one that replaced it, at the line that tells the
 * reader why they are on another page.
 */
export function storedPage(index: SiteIndex, problem: Problem): StoredPage | null {
  const survivor = survivorOf(problem, index.problems);
  if (survivor !== problem) return { movedTo: `${problemPath(survivor)}#from-${problem.id}` };
  if (problem.lifecycle !== 'active') return null;
  const view = problemView(index, problem);
  formulas(index).set(problem, hasFormula(view));
  healths(index).set(problem, pageHealth(index, problem, view.page));
  return { view };
}

/** The headers of the block `/*` in a Cloudflare `_headers` file. */
export function headersForAll(source: string): Record<string, string> {
  const lines = source.split('\n').filter((line) => !line.startsWith('#'));
  const block = lines.slice(lines.indexOf('/*') + 1);
  const end = block.findIndex((line) => !/^\s+\S/.test(line));
  return Object.fromEntries(
    block.slice(0, end === -1 ? undefined : end).map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  );
}

/** Every file, one at a time, because all of them together can be larger than memory. */
export function* buildPageFiles(
  index: SiteIndex,
  renderer: string,
  headers: string,
): Generator<[path: string, content: string | Uint8Array]> {
  const kept = index.data.problems.filter(
    (problem) => survivorOf(problem, index.problems).lifecycle === 'active',
  );
  const byId = new Map(kept.map((problem) => [problem.id, problem]));
  const recordOf = (id: string) => {
    const problem = byId.get(id);
    return problem && storedPage(index, problem);
  };
  const ids = [...byId.keys()];
  const packs = packsFor(ids, recordOf);
  const hashes: string[] = [];
  for (const [path, content] of buildPacks(PROBLEM_PAGES, packs, ids, recordOf)) {
    hashes.push(shortHash(content));
    yield [path, content];
  }
  const facts = { info: siteInfo(index), packs, headers: headersForAll(headers) };
  // The renderer is part of it, because it also decides what a page looks like.
  const meta: PagesMeta = { build: shortHash(JSON.stringify([renderer, facts, hashes])), ...facts };
  yield [PAGES_META, JSON.stringify(meta)];
}
