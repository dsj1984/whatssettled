import type { HttpClient } from '@whatssettled/adapter-kit';
import type { Dataset, Problem, StatementVersion } from '@whatssettled/core';
import { shorten } from '../pack.ts';
import { ReferenceUnavailable } from '../references.ts';
import type { CurrentVersions } from '../versions.ts';
import { headOf, type ProblemNames } from './wording.ts';

/**
 * Problems of the science lists of Left to Solve, of which we keep the title and no text,
 * because no license lets us. The site writes a page for programs about each one. The model
 * reads it once and it is never stored.
 */

const SOURCE = 'left-to-solve-science';
const MAX_CHARS = 6_000;

/** Health, genes and the brain get no text by a model until someone with that training reads it. */
const LEFT_OUT =
  /disease|epidemi|neuro|genet|\bgene\b|genom|\b[dr]na\b|virus|virotherapy|tumou?r|cancer|sequence analysis/i;

export interface PosedReader {
  /** What a problem asks, by the address of its page. Null when the page does not say. */
  readPosed(url: string): Promise<string | null>;
}

/** A heading in capitals, which some lists underline. */
const HEADING = /^[A-Z][A-Z ]{5,}$/;
const FIRST_HEADING = new Set(['STATEMENT', 'THE PROBLEM']);

/** What a page asks: the text from its first heading to the next one. */
export function statementIn(page: string): string | null {
  const lines = page.split('\n');
  const start = lines.findIndex((line) => FIRST_HEADING.has(line.trim()));
  if (start < 0) return null;
  const rest = lines.slice(start + 1).filter((line) => !/^-{3,}$/.test(line));
  const end = rest.findIndex((line) => HEADING.test(line.trim()));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim() || null;
}

export function createPosedReader(http: Pick<HttpClient, 'get'>): PosedReader {
  return {
    async readPosed(url) {
      try {
        return statementIn((await http.get(`${url}/agent.txt`)).body);
      } catch (cause) {
        throw new ReferenceUnavailable('Could not read a problem of Left to Solve', { cause });
      }
    },
  };
}

/** The problems that only these lists have, each with its one wording. */
export function posedByProblem(
  data: Pick<Dataset, 'statements'>,
  versions: CurrentVersions,
): Map<string, StatementVersion> {
  const found = new Map<string, StatementVersion>();
  const others = new Set<string>();
  for (const { id, problem_id, lifecycle } of data.statements) {
    if (lifecycle !== 'active') continue;
    const version = versions.nameOnly(id);
    const record = versions.recordVersions.get(version?.source_record_version_id ?? '');
    const subjects = record?.fields_json.subjects;
    const isPosed = version?.source_record_version_id?.startsWith(`${SOURCE}:`);
    if (version && isPosed && !LEFT_OUT.test(String(subjects))) found.set(problem_id, version);
    else others.add(problem_id);
  }
  for (const id of others) found.delete(id);
  return found;
}

const ABOUT_POSED = `The statement is what the text below asks. Some of these are tasks, such as \
"prove a better bound" or "give an example". Then ask about what the task would show: whether \
such a thing exists, or how large or small something can be. Leave out rules for sending in an \
answer, file formats, and which bound is the best one known. Ask in your own words, not in \
those of the text.`;

/** What the model gets about such a problem. Null when its page does not say what it asks. */
export async function describePosed(
  problem: Problem,
  version: StatementVersion,
  names: ProblemNames,
  reader: PosedReader,
): Promise<string | null> {
  const { url } = version.context_json;
  const text = typeof url === 'string' ? await reader.readPosed(url) : null;
  if (text === null) return null;
  return [
    ...headOf(problem, names),
    ABOUT_POSED,
    `<asked>\n${shorten(text, MAX_CHARS)}\n</asked>`,
  ].join('\n\n');
}
