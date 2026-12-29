import { decodeEntities, type HttpClient, stripTags } from '@whatssettled/adapter-kit';
import type { Dataset, Problem, StatementVersion } from '@whatssettled/core';
import { z } from 'zod';
import { shorten } from '../pack.ts';
import { isReadable, ReferenceUnavailable } from '../references.ts';
import type { CurrentVersions } from '../versions.ts';
import { headOf, type ProblemNames } from './wording.ts';

/**
 * Questions on MathOverflow, of which we keep the title and no text, because the license
 * of the text would spread to our own data. The model reads it once and it is never stored.
 */

const RECORD = 'mathoverflow:';
/** The interface takes so many numbers in one request, and few requests a day. */
const PER_REQUEST = 100;
const MAX_CHARS = 9_000;
/** Those named first say what a question is about. Later ones are often asides. */
const MAX_LINKS = 3;

export interface AskedReader {
  /** What somebody asked, by the number of the question. Null when it is gone. */
  readAsked(id: string): Promise<string | null>;
  /** The articles and papers that it links to, as far as we can read them. */
  linksIn(id: string): Promise<readonly string[]>;
}

const replySchema = z.object({
  items: z.array(z.object({ question_id: z.int(), body: z.string() })),
});

/** The questions that we list, so that those next to each other are read together. */
export function mathOverflowIds(records: Dataset['source_records']): string[] {
  return records
    .filter((row) => row.source_id === 'mathoverflow' && row.gone_at === null)
    .map((row) => row.native_id);
}

export function createAskedReader(http: HttpClient, ids: readonly string[]): AskedReader {
  const pages = new Map<number, Promise<ReadonlyMap<string, string>>>();
  const places = new Map(ids.map((id, index) => [id, Math.floor(index / PER_REQUEST)]));

  async function readPage(page: number): Promise<ReadonlyMap<string, string>> {
    const wanted = ids.slice(page * PER_REQUEST, (page + 1) * PER_REQUEST).join(';');
    const url = `https://api.stackexchange.com/2.3/questions/${wanted}?site=mathoverflow&filter=withbody&pagesize=${PER_REQUEST}`;
    try {
      const { items } = replySchema.parse(JSON.parse((await http.get(url)).body));
      return new Map(items.map(({ question_id, body }) => [String(question_id), body]));
    } catch (cause) {
      throw new ReferenceUnavailable('Could not read questions of MathOverflow', { cause });
    }
  }

  async function bodyOf(id: string): Promise<string> {
    const page = places.get(id);
    if (page === undefined) return '';
    const texts = pages.get(page) ?? readPage(page);
    pages.set(page, texts);
    return (await texts).get(id) ?? '';
  }

  return {
    async readAsked(id) {
      return decodeEntities(stripTags(await bodyOf(id))).trim() || null;
    },

    async linksIn(id) {
      const links = [...(await bodyOf(id)).matchAll(/href="([^"]+)"/g)].map(([, link = '']) =>
        decodeEntities(link).replace(/^http:/, 'https:'),
      );
      return [...new Set(links.filter(isReadable))].slice(0, MAX_LINKS);
    },
  };
}

export function askedByProblem(
  data: Pick<Dataset, 'statements'>,
  versions: CurrentVersions,
): Map<string, StatementVersion> {
  const found = new Map<string, StatementVersion>();
  for (const { id, problem_id, lifecycle } of data.statements) {
    const version = lifecycle === 'active' ? versions.nameOnly(id) : null;
    if (version?.source_record_version_id?.startsWith(RECORD)) found.set(problem_id, version);
  }
  return found;
}

const ABOUT_ASKED = `The statement is what the person asks below, on a website for \
mathematicians. The title is often shorthand, so go by the text. If it asks several things, \
ask about the main one, which the title names. Leave out what the person has tried and what \
they already know. If they ask for a reason, an example or a description, ask for that, and \
do not turn it into yes or no. Ask in your own words, not in theirs.`;

/** What the model gets about such a problem. Null when the question is gone. */
export async function describeAsked(
  problem: Problem,
  version: StatementVersion,
  names: ProblemNames,
  reader: AskedReader,
): Promise<string | null> {
  const id = version.source_record_version_id?.slice(RECORD.length).split('@')[0] ?? '';
  const text = await reader.readAsked(id);
  if (text === null) return null;
  return [
    ...headOf(problem, names),
    ABOUT_ASKED,
    `<asked>\n${shorten(text, MAX_CHARS)}\n</asked>`,
  ].join('\n\n');
}
