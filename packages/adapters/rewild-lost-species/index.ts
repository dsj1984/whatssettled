import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { FOUND_URL, manifest, WANTED_URL } from './manifest.ts';

const fieldsSchema = z.object({
  species: z.string().nullable(),
  last_seen: z.string().nullable(),
  years_lost: z.string().nullable(),
  status: z.string(),
});

/** The list that an entry stands on is its status. */
const STATUSES = { 'most wanted': 'stated_open', found: 'solved_unspecified' } as const;

/** The value after a label such as "Last Seen:", up to the end of its line. */
function lineOf(html: string, label: string): string | null {
  const [, value = ''] =
    new RegExp(`${label}:\\s*(?:&nbsp;|\\s)*</(?:b|strong)>(.*?)<(?:br|/p|/div)\\b`, 's').exec(
      html,
    ) ?? [];
  // A stray "<" stands after one of the names.
  return htmlToText(value).replace(/\s*<$/, '') || null;
}

/** Each entry is a heading with the common name, and then lines with labels. */
function entriesOf(html: string, status: keyof typeof STATUSES): ParsedRecord[] {
  return html.split(/<h2\b/).flatMap((part) => {
    const [, heading] = /^[^>]*>(.*?)<\/h2>/s.exec(part) ?? [];
    const species = lineOf(part, 'Scientific Name');
    if (!heading || !species) return [];
    const title = htmlToText(heading);
    // A year by itself, or with a place. "Last collected in 1996, from Australia" has one too.
    const last_seen = /\b1[89]\d\ds?\b|\b20\d\ds?\b/.exec(lineOf(part, 'Last Seen') ?? '')?.[0];
    return [
      {
        native_id: slugify(title),
        url: status === 'found' ? FOUND_URL : WANTED_URL,
        title,
        fields: {
          species,
          last_seen: last_seen ?? null,
          years_lost: /(?:over )?\d+/.exec(lineOf(part, 'Years Lost') ?? '')?.[0] ?? null,
          status,
        },
      },
    ];
  });
}

function parseLists(item: RawItem): ParsedRecord[] {
  const found = entriesOf(item.context.found ?? '', 'found');
  const isFound = new Set(found.map(({ native_id }) => native_id));
  const wanted = entriesOf(item.body, 'most wanted').filter((r) => !isFound.has(r.native_id));
  const records = [...wanted, ...found];
  // The same facts on two animals are a slip of the page, and we cannot tell whose they are.
  const names = records.map(({ fields }) => fields.species);
  return records.map((record) => {
    const { species } = record.fields;
    const isShared = names.filter((name) => name === species).length > 1;
    if (!isShared) return record;
    return { ...record, fields: { ...record.fields, species: null, years_lost: null } };
  });
}

/**
 * Animals, plants and fungi that Re:wild searches for, and those it has seen found. A species
 * that moves from one list to the other keeps its page. The year it was found is not read,
 * because the page has slips in it.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  // Both lists in one item, so that a species on both counts as found.
  async *fetch({ http }) {
    const wanted = await http.get(WANTED_URL);
    const found = await http.get(FOUND_URL);
    yield {
      name: 'lost-species',
      url: WANTED_URL,
      body: wanted.body,
      context: { found: found.body },
    };
  },

  parse: parseLists,

  emit(record) {
    const { species, last_seen, years_lost, status } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `lost-species:${record.native_id}`,
      title: `Has ${/['’]s\b|s’/.test(name) ? '' : 'the '}${name} been found again?`,
      names: [name, ...(species ? [species] : [])],
      label: 'The species',
      question: null,
      subfield: 'own:lost-species',
      tier: 'empirical',
      value: readStatus(STATUSES, status),
      word: status,
      url: record.url,
      article: record.url,
      facts: [
        ...(species ? [{ name: 'Scientific name', value: species }] : []),
        ...(last_seen ? [{ name: 'Last seen', value: last_seen }] : []),
        ...(years_lost ? [{ name: 'Lost for', value: `${years_lost} years` }] : []),
      ],
    });
  },

  shapeOf: (item) => parseLists(item).map(({ fields }) => fields),
  guards: { minRecords: 30, maxChangePct: 20, maxGonePct: 15 },
});
