import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const listSchema = z.strictObject({
  url: z.url({ protocol: /^https$/, hostname: /^www\.nasa\.gov$/ }),
  released: z.iso.date(),
  shortfalls: z.array(
    z.strictObject({
      name: z.string().min(1),
      /** By the number NASA gives them, which is part of the key of a page. */
      needs: z.record(z.string().regex(/^\d+\.\d\d$/), z.string().min(1)),
    }),
  ),
});

const fieldsSchema = z.object({ released: z.string(), shortfall: z.string() });

/** Aerospace engineering, in the numbers of OpenAlex. */
const SUBFIELD = '2202';

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/**
 * What space missions need and nobody can do yet, in the words of NASA. The list leaves out
 * what only NASA's own offices can settle, and the health of crews. A place before a colon
 * is ours, words in square brackets replace an abbreviation, and pointers to other
 * documents of NASA are cut.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { url, released, shortfalls } = listOf(item);
    const edition = released.slice(0, 4);
    return shortfalls.flatMap(({ name, needs }) =>
      Object.entries(needs).map(([number, title]) => ({
        native_id: `${edition}-${number}`,
        url,
        title,
        fields: { released, shortfall: name },
      })),
    );
  },

  emit(record) {
    const { released, shortfall } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `nasa-shortfall:${record.native_id}`,
      title: record.title ?? '',
      label: 'What is missing',
      question: null,
      subfield: SUBFIELD,
      tier: 'empirical',
      value: 'stated_open',
      word: 'Civil Space Shortfalls',
      url: record.url,
      article: record.url,
      on: released,
      saidBy: { id: 'nasa', name: 'NASA', kind: 'organization' },
      facts: [
        { name: 'Needed to', value: `${shortfall.charAt(0).toLowerCase()}${shortfall.slice(1)}` },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 130, maxChangePct: 5, maxGonePct: 5 },
});
