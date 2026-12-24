import {
  defineAdapter,
  type HttpClient,
  HttpError,
  isNamedPeriod,
  type ParsedRecord,
  periodFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { formatSpan, type YearRange } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const { baseUrl, path } = manifest.api;
const QUERY = `${baseUrl}${path}?q=resource.provenance:Chronontology`;
const PAGE_SIZE = 10;

/** Years are written as historians count them: -2670 is 2670 BC. */
const edge = z.object({
  at: z.string().optional(),
  notBefore: z.string().optional(),
  notAfter: z.string().optional(),
});
const resourceSchema = z.object({
  id: z.string(),
  provenance: z.literal('Chronontology'),
  names: z.record(z.string(), z.array(z.string())),
  hasTimespan: z.array(z.object({ begin: edge.optional(), end: edge.optional() })).default([]),
  hasCoreArea: z.array(z.string()).default([]),
});
const pageSchema = z.object({
  results: z.array(z.object({ resource: resourceSchema })),
  total: z.int(),
});
const placeSchema = z.object({
  prefName: z.object({ title: z.string() }).optional(),
  names: z.array(z.object({ title: z.string(), language: z.string().optional() })).default([]),
});

const fieldsSchema = z.object({ places: z.array(z.string()).min(1), span: z.string() });

/** "http://gazetteer.dainst.org/place/2359745" names the place 2359745. */
function placeId(url: string): string | null {
  return /\/place\/(\d+)$/.exec(url)?.[1] ?? null;
}

/**
 * The server cuts long answers off in the middle, without saying so. When that
 * happens, the same entries are read one at a time.
 */
async function readPage(http: HttpClient, from: number, size: number): Promise<unknown[]> {
  const { body } = await http.get(`${QUERY}&size=${size}&from=${from}`);
  try {
    return z.object({ results: z.array(z.unknown()) }).parse(JSON.parse(body)).results;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    if (size === 1) return [];
    const each: unknown[] = [];
    for (let i = 0; i < size; i += 1) each.push(...(await readPage(http, from + i, 1)));
    return each;
  }
}

async function placeName(http: HttpClient, id: string): Promise<string | null> {
  try {
    const { body } = await http.get(`https://gazetteer.dainst.org/doc/${id}.json`);
    const { prefName, names } = placeSchema.parse(JSON.parse(body));
    // It has official names too. The short one is what others write: "Albania".
    const english = names.filter(({ language }) => language === 'eng').map(({ title }) => title);
    return english.sort((a, b) => a.length - b.length)[0] ?? prefName?.title ?? null;
  } catch (error) {
    // Some entries point at places that the gazetteer has since removed.
    if (error instanceof HttpError && [403, 404, 410].includes(error.status)) return null;
    throw error;
  }
}

/** The entries name places by number, so each page is handed on with the names it needs. */
async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  const first = pageSchema.parse(JSON.parse((await http.get(`${QUERY}&size=1`)).body));
  const names = new Map<string, string | null>();
  for (let from = 0; from < first.total; from += PAGE_SIZE) {
    const results = await readPage(http, from, PAGE_SIZE);
    const page = pageSchema.parse({ results, total: first.total });
    const ids = page.results.flatMap(({ resource }) =>
      resource.hasCoreArea.flatMap((url) => placeId(url) ?? []),
    );
    const places: Record<string, string> = {};
    for (const id of new Set(ids)) {
      const name = names.has(id) ? names.get(id) : await placeName(http, id);
      names.set(id, name ?? null);
      if (name) places[id] = name;
    }
    yield {
      name: `period-${from}`,
      url: `${QUERY}&size=${PAGE_SIZE}&from=${from}`,
      body: JSON.stringify(page),
      context: { places: JSON.stringify(places) },
    };
  }
}

function yearsOf(value: z.output<typeof edge> | undefined): YearRange | null {
  const [first, last] = [value?.at ?? value?.notBefore, value?.at ?? value?.notAfter].map((year) =>
    /^-?\d+$/.test(year ?? '') && Number(year) !== 0 ? Number(year) : null,
  );
  return first != null && last != null && first <= last ? [first, last] : null;
}

function parsePage(item: RawItem): ParsedRecord[] {
  const names = z.record(z.string(), z.string()).parse(JSON.parse(item.context.places ?? '{}'));
  return pageSchema.parse(JSON.parse(item.body)).results.flatMap(({ resource }) => {
    const name = resource.names.en?.[0];
    const [when, ...others] = resource.hasTimespan;
    const [start, end] = [yearsOf(when?.begin), yearsOf(when?.end)];
    const places = resource.hasCoreArea.map((url) => names[placeId(url) ?? '']);
    // An unknown place would make the area look smaller than it is.
    const known = places.filter((place) => place !== undefined);
    if (!name || !isNamedPeriod(name) || !start || !end || others.length > 0) return [];
    if (known.length === 0 || known.length < places.length || start[0] > end[1]) return [];
    return [
      {
        native_id: resource.id,
        url: `${baseUrl}/period/${resource.id}`,
        title: name,
        fields: { places: known, span: formatSpan({ start, end }) },
      },
    ];
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  fetch: ({ http }) => fetchPages(http),
  probe: () => Promise.resolve(null),
  parse: parsePage,

  emit(record) {
    const { places, span } = fieldsSchema.parse(record.fields);
    return periodFacts({
      name: record.title ?? record.native_id,
      places,
      area: null,
      span,
      url: record.url,
      published: null,
      author: null,
      license: 'CC-BY-4.0',
      // On its own it gives one view, and a page is there to compare several.
      opens: false,
    });
  },

  shapeOf: (item) => pageSchema.parse(JSON.parse(item.body)).results,

  guards: { minRecords: 350, maxChangePct: 10, maxGonePct: 5 },
});
