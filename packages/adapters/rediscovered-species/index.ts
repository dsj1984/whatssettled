import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const yearSchema = z.string().regex(/^\d{4}$/);
const speciesSchema = z.strictObject({
  name: z.string().regex(/^[A-Z][a-z]+ [a-z-]+$/),
  kind: z.enum(['amphibian', 'bird', 'mammal']),
  last_seen: yearSchema.nullable(),
  found: yearSchema,
  /** What the table calls the type of rediscovery. Null where it does not say. */
  lost: z.enum(['extinct', 'time', 'type']).nullable(),
});
const listSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  paper: z.string().min(1),
  authors: z.string().min(1),
  year: yearSchema,
  published: z.iso.date(),
  species: z.array(speciesSchema),
});
const fieldsSchema = listSchema.omit({ species: true }).extend(speciesSchema.shape);

/** In the words of the paper: how it was lost. */
const LOST = {
  extinct: 'It had been called extinct',
  time: 'Nobody had seen it for an unusually long time',
  type: 'Nobody had seen it since the animal that it was described from',
} as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/**
 * Animals that were lost and then found. The table has 351. The ivory-billed woodpecker is left
 * out, because the paper itself says that its rediscovery is unconfirmed.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { species, ...about } = listOf(item);
    return species.map((each) => ({
      native_id: slugify(each.name),
      url: `https://doi.org/${about.doi}`,
      title: each.name,
      fields: { ...about, ...each },
    }));
  },

  emit(record) {
    const { name, kind, last_seen, found, lost, doi, paper, authors, year, published } =
      fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `lost-species:${record.native_id}`,
      title: `Has ${name}, a lost ${kind}, been found again?`,
      names: [name],
      label: 'The species',
      question: null,
      subfield: 'own:lost-species',
      tier: 'empirical',
      value: 'solved_unspecified',
      word: `rediscovered, ${found}`,
      url: record.url,
      article: record.url,
      on: published,
      saidBy: {
        id: `authors-of-${slugify(doi)}`,
        name: `${authors} (${year})`,
        kind: 'team',
      },
      facts: [
        ...(last_seen ? [{ name: 'Last seen before that', value: last_seen }] : []),
        { name: 'Found again', value: found },
        ...(lost ? [{ name: 'How it was lost', value: LOST[lost] }] : []),
        { name: 'Listed in', value: paper, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 340, maxChangePct: 5, maxGonePct: 5 },
});
