import type { HttpClient } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { ReferenceUnavailable } from '../references.ts';

export interface Paper {
  /** Its number at OpenAlex. */
  readonly id: string;
  readonly doi: string | null;
  readonly title: string;
  readonly year: number;
  readonly abstract: string;
}

export interface PaperSearch {
  /** The papers since a year that come closest in meaning, the closest first. */
  search(question: string, sinceYear: number, untilYear: number): Promise<Paper[]>;
  /** The papers with these numbers. */
  byId(ids: readonly string[]): Promise<Paper[]>;
}

const PER_SEARCH = 20;
/** Reviews say more often what is known by now, so some are always among the papers. */
const REVIEWS = 6;
const MIN_ABSTRACT_CHARS = 200;
const MAX_ABSTRACT_CHARS = 2_000;
const FIELDS = 'id,doi,title,publication_year,abstract_inverted_index';

const replySchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      doi: z.string().nullable(),
      title: z.string().nullable(),
      publication_year: z.int().nullable(),
      abstract_inverted_index: z.record(z.string(), z.array(z.int())).nullable(),
    }),
  ),
});

/** OpenAlex gives the places of each word instead of the text. */
function textOf(index: Readonly<Record<string, readonly number[]>>): string {
  return Object.entries(index)
    .flatMap(([word, places]) => places.map((place) => [place, word] as const))
    .sort(([a], [b]) => a - b)
    .map(([, word]) => word)
    .join(' ')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_ABSTRACT_CHARS);
}

export function createPaperSearch(http: HttpClient): PaperSearch {
  async function get(parameters: Readonly<Record<string, string>>): Promise<Paper[]> {
    const url = new URL('https://api.openalex.org/works');
    for (const [name, value] of Object.entries({ ...parameters, select: FIELDS })) {
      url.searchParams.set(name, value);
    }
    let body: string;
    try {
      ({ body } = await http.get(url.href));
    } catch (cause) {
      throw new ReferenceUnavailable('Could not search OpenAlex', { cause });
    }
    return replySchema.parse(JSON.parse(body)).results.flatMap((work) => {
      const abstract = textOf(work.abstract_inverted_index ?? {});
      const { title, publication_year: year } = work;
      if (!title || year === null || abstract.length < MIN_ABSTRACT_CHARS) return [];
      const doi = work.doi?.replace('https://doi.org/', '') ?? null;
      return { id: work.id.split('/').at(-1) ?? work.id, doi, title, year, abstract };
    });
  }

  return {
    async search(question, sinceYear, untilYear) {
      const years = Array.from({ length: untilYear - sinceYear + 1 }, (_, n) => sinceYear + n);
      const filter = `has_abstract:true,is_retracted:false,publication_year:${years.join('|')}`;
      const query = { 'search.semantic': question };
      const all = await get({ ...query, filter, 'per-page': String(PER_SEARCH) });
      const reviews = await get({
        ...query,
        filter: `${filter},type:review`,
        'per-page': String(REVIEWS),
      });
      // A preprint and its paper have the same title.
      const byTitle = new Map<string, Paper>();
      for (const paper of [...all, ...reviews]) {
        const title = paper.title.toLowerCase();
        if (!byTitle.has(title)) byTitle.set(title, paper);
      }
      return [...byTitle.values()];
    },

    byId: (ids) => get({ filter: `openalex:${ids.join('|')}`, 'per-page': String(ids.length) }),
  };
}
