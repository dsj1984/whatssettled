import {
  bestSolutionFacts,
  defineAdapter,
  htmlToText,
  type ParsedRecord,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, PAGES, type PageName } from './manifest.ts';
import { addressOf, COUNTRIES, DRAWINGS, OWN_PAGES } from './tours.ts';

const fieldsSchema = z.object({
  kind: z.enum(['countries', 'chips', 'stars', 'drawings', 'own-page']),
  stops: z.int().positive(),
  /** What the page says: "Optimal", or how far the tour can be from the shortest. */
  status: z.string().min(1),
  /** The length of the shortest tour found, with its unit where the page gives one. */
  shortest: z.string().nullable(),
  /** The length that no tour can go below. */
  bound: z.string().nullable(),
  found_by: z.string().nullable(),
  solved_in: z.string().nullable(),
});
type Fields = z.output<typeof fieldsSchema>;

const count = (text: string) => Number(text.replaceAll(',', ''));
const numbers = (n: number) => n.toLocaleString('en-US');

/** The rows of all tables of a page. Some rows are never closed, so each ends where the next starts. */
function rowsIn(html: string): string[][] {
  return html
    .split(/<tr\b/i)
    .slice(1)
    .map((row) =>
      [...row.matchAll(/<(t[hd])\b[^>]*>(.*?)<\/\1>/gis)].map(([, , cell = '']) =>
        htmlToText(cell),
      ),
    );
}

const tour = (
  native_id: string,
  title: string,
  url: string,
  fields: Partial<Fields> & Pick<Fields, 'kind' | 'stops' | 'status'>,
): ParsedRecord => ({
  native_id,
  title,
  url,
  fields: { shortest: null, bound: null, found_by: null, solved_in: null, ...fields },
});

/** "ja9847, Optimal, 491,924, 491,924, Keld Helsgaun" */
function summaryRows(kind: 'countries' | 'chips', item: RawItem): ParsedRecord[] {
  return rowsIn(item.body).flatMap(([name = '', status = '', bound, shortest, found_by]) => {
    const [, letters = '', stops] = /^([a-z]{2,3})(\d+)$/.exec(name) ?? [];
    if (!stops || !bound || !shortest) return [];
    const place = COUNTRIES[letters];
    if (kind === 'countries' && !place) throw new Error(`No country is known for "${name}"`);
    const title =
      kind === 'countries'
        ? `What is the shortest round trip through ${numbers(Number(stops))} cities in ${place}?`
        : `What is the shortest round trip through the ${numbers(Number(stops))} points of the computer chip “${name}”?`;
    return [
      tour(name, title, item.url, {
        kind,
        stops: Number(stops),
        // The table writes "x.x%" where nobody has worked out a bound.
        status: status === 'x.x%' ? 'no bound yet' : status,
        shortest,
        bound: bound === 'xxx' ? null : bound,
        found_by: found_by || null,
      }),
    ];
  });
}

/** "109,399, HYG, Optimal", or a share such as "0.0000043" by which the tour can be too long. */
function starRows(item: RawItem): ParsedRecord[] {
  return rowsIn(item.body).flatMap(([stops = '', , status = '']) => {
    if (!/^[\d,]+$/.test(stops) || !status) return [];
    return [
      tour(
        `stars${count(stops)}`,
        `What is the shortest round trip through ${stops} stars?`,
        item.url,
        {
          kind: 'stars',
          stops: count(stops),
          status: status === 'Optimal' ? status : `within a factor of ${status}`,
        },
      ),
    ];
  });
}

/** "mona-lisa100K, 5,757,191 Yuichi Nagata (2009)" */
function drawingRows(item: RawItem): ParsedRecord[] {
  return rowsIn(item.body).flatMap(([name = '', best = '']) => {
    const picture = DRAWINGS[name];
    const [, shortest, found_by] = /^([\d,]+) (.+)$/.exec(best) ?? [];
    if (!picture || !shortest || !found_by) return [];
    const stops = Number(/(\d+)K$/.exec(name)?.[1]) * 1000;
    const title = `What is the shortest line that draws ${picture} through ${numbers(stops)} points?`;
    return [
      tour(name, title, item.url, {
        kind: 'drawings',
        stops,
        status: 'best known tour',
        shortest,
        found_by,
      }),
    ];
  });
}

const READERS: Readonly<Record<PageName, (item: RawItem) => ParsedRecord[]>> = {
  countries: (item) => [...summaryRows('countries', item), ...ownPages()],
  chips: (item) => summaryRows('chips', item),
  stars: starRows,
  drawings: drawingRows,
};

function ownPages(): ParsedRecord[] {
  return Object.entries(OWN_PAGES).map(([id, { title, page, isSolved, ...fields }]) =>
    tour(id, title, addressOf(page), {
      ...fields,
      kind: 'own-page',
      status: isSolved ? 'Optimal' : 'best reported tour',
    }),
  );
}

function toursIn(item: RawItem): ParsedRecord[] {
  const [name] = Object.entries(PAGES).find(([, url]) => url === item.url) ?? [];
  if (!name) throw new Error(`Nothing is known about ${item.url}`);
  return READERS[name as PageName](item);
}

/**
 * Round trips that visit each place of a list once. The question is famous, because the number of
 * possible trips explodes, and a proof that none is shorter takes years of computing.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: toursIn,

  emit(record) {
    const { status, shortest, bound, found_by, stops, solved_in } = fieldsSchema.parse(
      record.fields,
    );
    const isSolved = status === 'Optimal';
    const known = isSolved
      ? shortest && `${shortest}. No round trip is shorter`
      : shortest && `A round trip of ${shortest}`;
    return bestSolutionFacts({
      key: `salesman-tour:${record.native_id}`,
      title: record.title ?? record.native_id,
      names: ['traveling salesman problem', record.native_id],
      question: `Visit each of ${numbers(stops)} places once and return to the start. Which order makes the trip as short as possible? This is one case of the traveling salesman problem.`,
      subfield: 'msc:90',
      isSolved,
      word: status,
      url: record.url,
      on: solved_in,
      answer: known,
      facts: [
        ...(!isSolved && bound ? [{ name: 'What no round trip can beat', value: bound }] : []),
        ...(found_by ? [{ name: 'Found by', value: found_by }] : []),
        ...(solved_in ? [{ name: 'Proved in', value: solved_in }] : []),
      ],
    });
  },

  shapeOf: (item) => toursIn(item).map(({ fields }) => fields),
  guards: { minRecords: 140, maxChangePct: 20, maxGonePct: 5 },
});
