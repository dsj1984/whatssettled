import {
  carcinogenFacts,
  defineAdapter,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const LIST =
  'https://ntp.niehs.nih.gov/sites/default/files/ntp/roc/content/listed_substances_508.pdf';

const substanceSchema = z.strictObject({
  title: z.string().endsWith('?'),
  /** As the report writes it. */
  name: z.string().min(1),
  listing: z.string().min(1),
});
const listSchema = z.strictObject({
  published: z.iso.date(),
  substances: z.record(z.string(), substanceSchema),
});
const fieldsSchema = substanceSchema.omit({ title: true }).extend({ published: z.iso.date() });

const LISTINGS = {
  'Known to be a human carcinogen': 'confirmed',
  'Reasonably anticipated to be a human carcinogen': 'candidate',
} as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/** What causes cancer in people, by a report that the law asks for. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { published, substances } = listOf(item);
    return Object.entries(substances).map(([id, { title, ...substance }]) => ({
      native_id: id,
      url: LIST,
      title,
      fields: { ...substance, published },
    }));
  },

  emit(record) {
    const { name, listing, published } = fieldsSchema.parse(record.fields);
    return carcinogenFacts({
      substance: record.native_id,
      name,
      title: record.title ?? name,
      value: readStatus(LISTINGS, listing),
      word: listing,
      url: record.url,
      on: published,
      facts: [{ name: 'In the 15th Report on Carcinogens', value: `${name}: ${listing}` }],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 240, maxChangePct: 10, maxGonePct: 5 },
});
