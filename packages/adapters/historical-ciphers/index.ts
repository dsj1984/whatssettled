import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, RECORDS } from './manifest.ts';

/** The numbers its search gives to the states of a document. The fourth is for bare keys. */
const STATES = { decrypted: 1, 'non-decrypted': 2, 'partially-decrypted': 3 } as const;

const STATUS = {
  Decrypted: 'solved_unspecified',
  'Non-decrypted': 'stated_open',
  'Partially decrypted': 'stated_open',
} as const;

const fieldsSchema = z.object({
  status: z.string(),
  place: z.string(),
  years: z.string().nullable(),
  author: z.string().nullable(),
  pages: z.string().nullable(),
});

/** The database escapes some quotation marks twice, and under a name that does not exist. */
const textOf = (html: string) =>
  htmlToText(html)
    .replace(/&lsquot;/g, '’')
    .trim();

function rowsIn(item: RawItem) {
  return [...item.body.matchAll(/<tr\b[^>]*\bdata-key="(\d+)".*?<\/tr>/gs)].map(
    ([row, id = '']) => {
      const cells = [...row.matchAll(/<td\b[^>]*\bdata-name="(\w+)">(.*?)<\/td>/gs)];
      return { id, cells: Object.fromEntries(cells.map(([, name, cell]) => [name, cell ?? ''])) };
    },
  );
}

/** "1718", "1704–1708", or null when the database gives no year. */
export function yearsOf(text: string): string | null {
  const [first, last] = text.match(/\b\d{3,4}\b/g) ?? [];
  if (!first) return null;
  return last && last !== first ? `${first}–${last}` : first;
}

/** The person alone: no years of life, office or guess, and nobody in place of a blank. */
export function authorOf(text: string): string | null {
  const name = (text.split(/[(,:]/)[0] ?? '').trim();
  return /^\p{Lu}[^?[\]]*\p{L}\.?$/u.test(name) && !/\.\.\.|secretariat|manuscripts/i.test(name)
    ? name
    : null;
}

async function* fetchStates(http: HttpClient): AsyncIterable<RawItem> {
  for (const [name, state] of Object.entries(STATES)) {
    const url = `${RECORDS}RecordsList?cmd=search&x_status=${state}&recperpage=ALL`;
    yield { name: `${name}.html`, url, body: (await http.get(url)).body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchStates(http),

  parse: (item) =>
    rowsIn(item).flatMap(({ id, cells }) => {
      // A few keys are filed as if they were letters.
      if (textOf(cells.record_type ?? '') !== 'Cipher') return [];
      const [, author = ''] = /<b>(.*?)<\/b>/s.exec(cells.c_author ?? '') ?? [];
      return [
        {
          native_id: id,
          url: `${RECORDS}RecordsView/${id}`,
          title: `Coded document ${id}`,
          fields: {
            status: textOf(cells.status ?? ''),
            // After the shelf mark comes the name of a file, in small print.
            place: textOf((cells.c_holder ?? '').replace(/<small>.*?<\/small>/s, ''))
              .replace(/,(?=\S)/g, ', ')
              .replace(/[\s.,]+$/, ''),
            years: yearsOf(textOf(cells.c_cates ?? '')),
            author: authorOf(textOf(author)),
            pages: textOf(cells.number_of_pages ?? '') || null,
          },
        },
      ];
    }),

  emit(record) {
    const { status, place, years, author, pages } = fieldsSchema.parse(record.fields);
    const [city = ''] = place.split(',');
    const about = [author ?? city, years].filter(Boolean).join(', ');
    return listedFacts({
      key: `cipher:${record.native_id}`,
      title: `Can coded document ${record.native_id} be read?${about ? ` (${about})` : ''}`,
      names: [record.title ?? ''],
      label: 'The document',
      question: 'Can we read what this old document says in secret writing?',
      subfield: 'own:coded-documents',
      tier: 'interpretive',
      value: readStatus(STATUS, status),
      word: status,
      url: record.url,
      article: record.url,
      facts: [
        ...(author ? [{ name: 'Written by', value: author }] : []),
        ...(years ? [{ name: 'Year', value: years }] : []),
        ...(place ? [{ name: 'Kept in', value: place }] : []),
        ...(pages ? [{ name: 'Pages', value: pages }] : []),
      ],
    });
  },

  shapeOf: (item) => rowsIn(item).map(({ cells }) => cells),
  guards: { minRecords: 2300, maxChangePct: 10, maxGonePct: 5 },
});
