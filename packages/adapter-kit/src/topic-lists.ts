import type { StatementTopicInput } from '@whatssettled/core';
import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/**
 * What the readers of large tables share. A table with thousands of small entries would bury
 * everything else if each had a page, so a file in this repository sorts them into topics, and
 * each topic has one page that lists its entries.
 */

const https = z.url({ protocol: /^https$/ });

/** The name of an entry, what the table says about it, and the end of its address. */
const entrySchema = z.array(z.string()).min(2).max(3);
const listsSchema = z.array(
  z.strictObject({ name: z.string().min(1), entries: z.array(entrySchema).min(1) }),
);

const pageSchema = z.strictObject({
  title: z.string().endsWith('?'),
  /** What the entries say together, in our words. */
  word: z.string().min(1),
  /** Names of the topic that sorts it, where pages are counted in groups. */
  group: z.string().min(1).optional(),
  subfield: z.string().optional(),
  url: https.optional(),
  lists: listsSchema.min(1),
});

const fileSchema = z.strictObject({
  list: z.string().min(1),
  url: https,
  /** When the entries were decided or measured, if at one time. */
  decided: z.string().optional(),
  subfield: z.string().min(1),
  /** The heading over the entries. */
  heading: z.string().min(1),
  /** How to read them. */
  note: z.string().min(1),
  /** The start of the addresses of the entries. */
  base: https.optional(),
  /** Facts that hold for every page, such as who measured what. */
  details: z.record(z.string(), z.string().min(1)).default({}),
  /** By a name that is part of the key of a page. Never rename them. */
  pages: z.record(z.string().regex(/^[a-z\d-]+$/), pageSchema),
});

const fieldsSchema = z.object({
  base: z.string().nullable(),
  decided: z.string().nullable(),
  details: z.record(z.string(), z.string()),
  heading: z.string(),
  list: z.string(),
  lists: listsSchema,
  note: z.string(),
  subfield: z.string(),
  word: z.string(),
});

const fileOf = (item: RawItem) => fileSchema.parse(JSON.parse(item.body));

export interface TopicListSource extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
  /** `partly_settled` when some of the entries on every page still wait for a second look. */
  readonly value: 'solved_unspecified' | 'partly_settled';
}

export function defineTopicLists({ keyPrefix, value, ...source }: TopicListSource) {
  return defineAdapter({
    ...source,

    parse(item) {
      const { pages, url, base = null, decided = null, ...shared } = fileOf(item);
      return Object.entries(pages).map(([name, { title, url: page = url, ...own }]) => ({
        native_id: name,
        url: page,
        title,
        fields: { ...shared, base, decided, ...own },
      }));
    },

    emit(record) {
      const fields = fieldsSchema.parse(record.fields);
      const { base, decided, details, heading, list, lists, note, subfield, word } = fields;
      const topic: StatementTopicInput = {
        title: heading,
        note,
        ...(base ? { base } : {}),
        findable: true,
        lists: lists.map(({ name, entries }) => ({
          name: `${name}: ${entries.length.toLocaleString('en-US')}`,
          entries: entries.map(([entry = '', text, at]) => ({
            name: entry,
            ...(text ? { text } : {}),
            ...(at ? { at } : {}),
          })),
        })),
      };
      return listedFacts({
        key: `${keyPrefix}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The question',
        question: null,
        subfield,
        tier: 'empirical',
        value,
        word,
        url: record.url,
        article: record.url,
        on: decided,
        facts: [
          ...Object.entries(details).map(([name, text]) => ({ name, value: text })),
          { name: 'Listed in', value: list, url: record.url },
        ],
        topic,
      });
    },

    shapeOf: (item) => [{ ...fileOf(item), pages: {} }],
  });
}
