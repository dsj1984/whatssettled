import { type HttpClient, HttpError, stripTags } from '@whatssettled/adapter-kit';
import {
  type Dataset,
  type ListLead,
  type ListLeads,
  placeOfSubfield,
  samePage,
} from '@whatssettled/core';
import { z } from 'zod';

// Follows the references of the papers that our sources rest on, one step back and one step
// forward, and keeps the papers whose title promises a list of questions. It reads OpenAlex, which
// is free and CC0, and no model. An agent of a volunteer then opens each paper and judges it.

const API = 'https://api.openalex.org/works';
const DAY_MS = 24 * 60 * 60_000;
const SEARCH_EVERY_DAYS = 30;
/** As many as OpenAlex sends at once. */
const PAGE = 100;
/** Papers of ours in one request. */
const AT_ONCE = 50;
/** A batch costs a fifth of a cent of the ten that OpenAlex gives a network each day for free. */
const BATCHES = 10;
/** So many wait for an agent. What an agent judged stays away from later lists by itself. */
export const MOST_LEADS = 1500;
/** Licenses under which a question may be copied word for word. */
const LICENSES: Readonly<Record<string, string>> = {
  'cc-by': 'CC-BY-4.0',
  cc0: 'CC0-1.0',
  'public-domain': 'public domain',
};
/** What OpenAlex looks for. It matches whole words and ignores their endings. */
const PHRASES = [
  'open problems',
  'open questions',
  'unsolved problems',
  'unresolved questions',
  'unanswered questions',
  'outstanding questions',
  'research priorities',
  'research questions',
  'priority setting',
  'priority questions',
  'key questions',
  'important questions',
  'fundamental questions',
  'big questions',
  'grand challenges',
  'horizon scan',
  'knowledge gaps',
  'evidence gaps',
];
/** Promises a list, and is not only the last section of a review or a text about the method. */
const PROMISES =
  /\b(?:open|unsolved|unresolved|unanswered|outstanding|key|important|fundamental|big|priority|research)\s+(?:\w+\s+){0,2}(?:questions|problems)\b|\bresearch priorities\b|\bpriority setting partnership\b|\bgrand challenges\b|\bhorizon scan\b|\b(?:knowledge|evidence) gaps\b/i;
const IS_NO_LIST =
  /\bprotocol\b|\bCHNRI method\b|\bbibliometric\b|\bcase study\b|^correction\b|\bcorrigendum\b|\berratum\b|\bdecision letter\b|\bhow to\b|\bmethods? for\b|\bresearch questions? (?:in|for) (?:qualitative|systematic)\b/i;
/** A number in the title, or a partnership that votes on a top ten, is nearly always a list. */
const IS_SURELY_LIST =
  /\b(?:\d{1,3}|ten|twenty|fifty|hundred)\b[^:]*\b(?:questions|problems|priorities|challenges|gaps)\b|\btop (?:10|ten)\b|\bpartnership\b|\b(?:unsolved|open) problems\b/i;

const workSchema = z.object({
  id: z.string(),
  doi: z.string().nullable(),
  title: z.string().nullable(),
  publication_year: z.int().nullable(),
  best_oa_location: z.object({ license: z.string().nullable() }).nullable(),
  primary_topic: z.object({ subfield: z.object({ id: z.string() }) }).nullable(),
});
type Work = z.infer<typeof workSchema>;
const answerSchema = z.object({ meta: z.object({ count: z.int() }), results: z.array(workSchema) });
const idsSchema = z.object({ results: z.array(z.object({ id: z.string() })) });

const numberOf = (id: string) => id.split('/').at(-1) ?? id;

/** The DOI of every paper that a source of ours takes a position from. */
export function papersOfSources({ positions }: Pick<Dataset, 'positions'>): string[] {
  const dois = positions
    // Problems from preprints are too many to follow.
    .flatMap(({ source_url }) => (/arxiv/i.test(source_url) ? [] : samePage(source_url)))
    .filter((page) => /^10\.\d{4,9}\//.test(page) && !/[,|]/.test(page));
  return [...new Set(dois)].sort();
}

function leadOf(work: Work, found: ListLead['found']): ListLead | null {
  const title = stripTags(work.title ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const license = LICENSES[work.best_oa_location?.license ?? ''];
  if (!title || !work.doi || !license || !PROMISES.test(title) || IS_NO_LIST.test(title)) {
    return null;
  }
  const place = placeOfSubfield(numberOf(work.primary_topic?.subfield.id ?? ''));
  return {
    id: numberOf(work.id),
    title,
    url: work.doi,
    year: work.publication_year,
    license,
    fields: place ? [place.rows[0].id] : [],
    found,
  };
}

/** Surely a list first, and among those the newest, since its questions are open most likely. */
function byPromise(a: ListLead, b: ListLead): number {
  const sure = (lead: ListLead) => Number(IS_SURELY_LIST.test(lead.title));
  return sure(b) - sure(a) || (b.year ?? 0) - (a.year ?? 0) || (a.id < b.id ? -1 : 1);
}

export interface LeadOptions {
  readonly data: Pick<Dataset, 'positions'>;
  readonly http: HttpClient;
  readonly state: ListLeads;
  readonly now: Date;
  /** Batches of papers in this run. */
  readonly batches?: number;
}

/**
 * Goes on where the last run stopped. A new round begins a month after the last one ended, and
 * between them this returns null. OpenAlex stops us when its free budget for the day is spent,
 * and then the next run asks again.
 */
export async function findLeads({
  data,
  http,
  state,
  now,
  batches = BATCHES,
}: LeadOptions): Promise<ListLeads | null> {
  const { searched_at, after } = state;
  const isResting =
    after === null &&
    searched_at !== null &&
    now.getTime() - Date.parse(searched_at) < SEARCH_EVERY_DAYS * DAY_MS;
  if (isResting) return null;

  const ask = async (filter: string, select: string) => {
    const query = new URLSearchParams({ filter, select, per_page: String(PAGE) });
    return JSON.parse((await http.get(`${API}?${query}`)).body) as unknown;
  };
  const title = `title.search:${PHRASES.map((phrase) => `"${phrase}"`).join('|')}`;
  const license = `best_oa_location.license:${Object.keys(LICENSES).join('|')}`;
  const fields = 'id,doi,title,publication_year,best_oa_location,primary_topic';
  /** Without a key OpenAlex sends the first page only, so a long answer is asked for in halves. */
  const linked = async (way: 'cited_by' | 'cites', batch: readonly string[]): Promise<Work[]> => {
    const filter = `${way}:${batch.join('|')},${license},${title}`;
    const { meta, results } = answerSchema.parse(await ask(filter, fields));
    if (meta.count <= PAGE || batch.length === 1) return results;
    const half = Math.ceil(batch.length / 2);
    return [
      ...(await linked(way, batch.slice(0, half))),
      ...(await linked(way, batch.slice(half))),
    ];
  };

  const ours = papersOfSources(data);
  const known = new Set(ours);
  // One that became a source since then is no lead any more.
  const leads = new Map(
    state.leads.filter(({ url }) => !known.has(samePage(url))).map((lead) => [lead.id, lead]),
  );
  const rest = after === null ? ours : ours.filter((doi) => doi > after);
  let reached = after;
  let isOver = rest.length === 0;
  try {
    for (let n = 0; n < batches && !isOver; n += 1) {
      const batch = rest.slice(n * AT_ONCE, (n + 1) * AT_ONCE);
      const { results } = idsSchema.parse(await ask(`doi:${batch.join('|')}`, 'id'));
      const ids = results.map(({ id }) => numberOf(id));
      if (ids.length > 0) {
        for (const [way, found] of [
          ['cited_by', 'cited'],
          ['cites', 'citing'],
        ] as const) {
          for (const work of await linked(way, ids)) {
            const lead = leadOf(work, found);
            if (lead && !known.has(samePage(lead.url)) && !leads.has(lead.id))
              leads.set(lead.id, lead);
          }
        }
      }
      reached = batch.at(-1) ?? reached;
      isOver = (n + 1) * AT_ONCE >= rest.length;
    }
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 429)) throw error;
  }
  return {
    searched_at: isOver ? now.toISOString() : searched_at,
    after: isOver ? null : reached,
    leads: [...leads.values()].sort(byPromise).slice(0, MOST_LEADS),
  };
}
