import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const roadSchema = z.strictObject({
  from: z.string().min(1),
  to: z.string().min(1),
  certainty: z.string(),
  /** Ancient lists and maps of roads that have it. */
  named_in: z.array(z.string().min(1)).optional(),
});
const listSchema = z.strictObject({
  url: z.url({ protocol: /^https$/, hostname: /^doi\.org$/ }),
  published: z.iso.date(),
  roads: z.array(roadSchema),
});
const fieldsSchema = roadSchema.extend({ published: z.string() });

/** In its paper, "hypothetical" is for "identified but not located roads". */
const CERTAINTY = { Certain: 'solved_unspecified', Hypothetical: 'stated_open' } as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/**
 * Roads that the map calls hypothetical somewhere on their way, and those it calls certain all
 * the way. The other 5,500 are "conjectured": known, and drawn as well as the sources allow.
 * Pieces without two named ends, such as "Lewis 104", are left out.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { url, published, roads } = listOf(item);
    return roads.map(({ from, to, ...road }) => ({
      native_id: slugify(`${from} ${to}`),
      url,
      title: `Roman road from ${from} to ${to}`,
      fields: { ...road, from, to, published },
    }));
  },

  emit(record) {
    const { from, to, certainty, named_in, published } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `roman-road:${record.native_id}`,
      title: `Where did the Roman road from ${from} to ${to} run?`,
      names: [record.title ?? ''],
      label: 'The road',
      question: null,
      subfield: 'own:roman-roads',
      tier: 'interpretive',
      value: readStatus(CERTAINTY, certainty),
      word: certainty,
      url: record.url,
      article: record.url,
      on: published,
      facts: named_in ? [{ name: 'Named in', value: named_in.join(', ') }] : [],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 380, maxChangePct: 5, maxGonePct: 5 },
});
