import {
  defineAdapter,
  type FactsInput,
  firstTable,
  type HttpClient,
  htmlToText,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { shortHash, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { GROUPS, LISTS, WORDS } from './lists.ts';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  drug: z.string().min(1),
  /** The use that was approved, in the words of the FDA. */
  indication: z.string().min(1),
  approved_on: z.iso.date(),
  list: z.enum(WORDS),
  group: z.enum(GROUPS),
  /** When the approval became a full one, or was withdrawn. */
  decided_on: z.iso.date().nullable(),
  /** When the last of the required trials was to end, by the first plan. */
  trials_due: z.iso.date().nullable(),
});
type Fields = z.output<typeof fieldsSchema>;

const POSITIONS = {
  Ongoing: 'approved_early',
  'Verified Clinical Benefit': 'benefit_verified',
  Withdrawn: 'approval_withdrawn',
} as const;

/** OpenAlex subfields: oncology, infectious diseases, and pharmacology for the rest. */
const SUBFIELDS = { cancer: ['2730'], infection: ['2725'], other: ['3004'] } as const;

/** The heads of the columns that are read. A table with others stops the run. */
const COLUMNS = [
  /^(?:drug|proprietary) name$/i,
  /indication$/i,
  /^(?:aa|accelerated approval) date$/i,
];

/** "6/15/2020". Null for a cell without a date, such as "To be determined". */
function dateIn(cell: string): string | null {
  const [, month, day, year] = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(cell) ?? [];
  if (!month || !day || !year) return null;
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return z.iso.date().safeParse(date).success ? date : null;
}

interface Row extends Fields {
  readonly url: string;
}

function rowsOf(list: string, html: string): Row[] {
  const page = LISTS[list];
  if (!page) throw new Error(`Nobody asked for the list ${list}`);
  const [head = [], ...rows] = firstTable(html)
    .map((cells) => cells.map(htmlToText))
    .filter((cells) => cells.some((cell) => cell !== ''));
  // An empty list can lose its table.
  if (rows.length === 0) return [];
  if (!COLUMNS.every((name, i) => name.test(head[i] ?? ''))) {
    throw new Error(`The table of ${list} has other columns: ${head.join(' | ')}`);
  }
  return rows.map((cells) => {
    const [drug = '', indication = '', approved = ''] = cells;
    const last = dateIn(cells.at(-1) ?? '');
    const isOngoing = page.word === 'Ongoing';
    const fields = fieldsSchema.parse({
      drug,
      indication,
      approved_on: dateIn(approved),
      list: page.word,
      group: page.group,
      decided_on: isOngoing ? null : last,
      trials_due: isOngoing ? last : null,
    });
    return { ...fields, url: page.url };
  });
}

/**
 * One row for each use of a drug. A list has a row for each required trial, and repeats some.
 * While the FDA moves an approval, two lists can hold it. The one that decides counts.
 */
function joinRows(rows: readonly Row[]): Row {
  const [first, ...others] = rows.toSorted((a, b) => WORDS.indexOf(b.list) - WORDS.indexOf(a.list));
  if (!first) throw new Error('No row to join');
  const due = [first, ...others].flatMap((row) => row.trials_due ?? []).sort();
  return { ...first, trials_due: first.decided_on ? null : (due.at(-1) ?? null) };
}

function groupBy(rows: readonly Row[], key: (row: Row) => string): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return groups;
}

const sameWords = (text: string) => slugify(text.replace(/[^\p{L}\p{N}]+/gu, ' '));

/**
 * The FDA gives no numbers. A drug and the day it was approved name an approval, and only
 * where several uses were approved on one day does the text of the use tell them apart. So
 * a correction of the text, which is likely when a list changes, does not make a new page.
 */
function parseLists(item: RawItem): ParsedRecord[] {
  const pages = z.record(z.string(), z.string()).parse(JSON.parse(item.body));
  const rows = Object.entries(pages).flatMap(([list, html]) => rowsOf(list, html));
  const brand = (row: Row) => slugify(row.drug.replace(/\(.*$/, ''));
  return [...groupBy(rows, (row) => `${brand(row)}-${row.approved_on}`)].flatMap(
    ([id, sameDay]) => {
      const uses = groupBy(sameDay, (row) => sameWords(row.indication));
      return [...uses].map(([use, same]) => {
        const { url, ...fields } = joinRows(same);
        return {
          native_id: uses.size === 1 ? id : `${id}-${shortHash(use)}`,
          url,
          title: titleOf(fields),
          fields,
        };
      });
    },
  );
}

const LONGEST_USE = 80;

/** The start of the FDA's text about the use, as it is. A shorter form could change its meaning. */
function titleOf({ drug, indication, approved_on }: Fields): string {
  const cut = indication.slice(0, LONGEST_USE + 1).replace(/[\s,;:(]+\S*$/, '');
  const use = indication.length <= LONGEST_USE ? indication.replace(/\.$/, '') : `${cut}…`;
  return `${drug}, approved early in ${approved_on.slice(0, 4)}: “${use}”`;
}

async function* fetchLists(http: HttpClient): AsyncIterable<RawItem> {
  const pages: Record<string, string> = {};
  for (const [list, { url }] of Object.entries(LISTS)) pages[list] = (await http.get(url)).body;
  // Together, because one approval can be on two lists.
  yield { name: 'lists.json', url: manifest.homeUrl, body: JSON.stringify(pages), context: {} };
}

function factsOf({ decided_on, trials_due, list }: Fields): { name: string; value: string }[] {
  const decided = decided_on ?? 'Date not given';
  if (list === 'Withdrawn') {
    return [
      { name: 'Withdrawn', value: decided },
      { name: 'Reason', value: 'The list does not give one' },
    ];
  }
  const dates =
    list === 'Verified Clinical Benefit'
      ? [{ name: 'Full approval', value: decided }]
      : trials_due
        ? [{ name: 'Planned end of the required trials', value: trials_due }]
        : [];
  // A maker can stop selling a drug, and the lists keep it.
  return [...dates, { name: 'Still on sale', value: 'The list does not say' }];
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // Each page says on its own when it changed, so a check would cost as much as a read.
  probe: async () => null,
  fetch: ({ http }) => fetchLists(http),
  parse: parseLists,

  emit(record): FactsInput {
    const fields = fieldsSchema.parse(record.fields);
    const { drug, indication, approved_on, decided_on, group, list } = fields;
    const body = `The FDA approved ${drug} early for this use: “${indication}”`;
    return {
      page: {
        key: `${manifest.id}:${record.native_id}`,
        title: record.title ?? drug,
        names: [drug],
        subfields: [...SUBFIELDS[group]],
        opens: true,
      },
      statements: [
        {
          key: 'approval',
          role: 'main',
          label: 'The approval',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: {
            basis: 'description',
            facts: [{ name: 'Early approval', value: approved_on }, ...factsOf(fields)],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'approval',
          tier: 'empirical',
          value: readStatus(POSITIONS, list),
          original_word: list,
          source_url: record.url,
          asserted_at: decided_on ?? approved_on,
        },
      ],
    };
  },

  shapeOf: (item) =>
    Object.entries(JSON.parse(item.body) as Record<string, string>).map(([list, html]) => ({
      list,
      rows: firstTable(html).length,
    })),
  guards: { minRecords: 250, maxChangePct: 5, maxGonePct: 3 },
});
