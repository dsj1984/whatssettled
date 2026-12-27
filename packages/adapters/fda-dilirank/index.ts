import { defineAdapter, liverHarmFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const drugSchema = z.strictObject({
  title: z.string().endsWith('?'),
  /** As the FDA writes it, with the salt. */
  name: z.string().min(1),
  concern: z.string().min(1),
  /** The part of the label that names the liver. */
  label: z.string().min(1),
});
const listSchema = z.strictObject({
  published: z.iso.date(),
  drugs: z.record(z.string(), drugSchema),
});
const fieldsSchema = drugSchema.omit({ title: true }).extend({ published: z.iso.date() });

/** "Less" is about how severe the harm is. That the drug causes it is as sure as for "Most". */
const CONCERNS = {
  Most: 'confirmed',
  Less: 'confirmed',
  // The FDA saw no sign of it. That does not rule it out.
  No: 'unlikely',
  Ambiguous: 'stated_open',
} as const;

const MEANING: Readonly<Record<string, string>> = {
  Most: 'most concern, verified',
  Less: 'less concern, verified',
  No: 'no concern, verified',
  Ambiguous: 'cause not determined',
};

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/** Which approved drugs harm the liver, by their labels and by the studies. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const { published, drugs } = listOf(item);
    return Object.entries(drugs).map(([id, { title, ...drug }]) => ({
      native_id: id,
      url: manifest.homeUrl,
      title,
      fields: { ...drug, published },
    }));
  },

  emit(record) {
    const { name, concern, label, published } = fieldsSchema.parse(record.fields);
    const word = MEANING[concern] ?? concern;
    return liverHarmFacts({
      drug: record.native_id,
      name,
      title: record.title ?? name,
      value: readStatus(CONCERNS, concern),
      word,
      url: record.url,
      on: published,
      facts: [
        { name: 'Group in the FDA ranking', value: word },
        ...(label === 'No match'
          ? []
          : [{ name: 'Where the label names the liver', value: label }]),
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 900, maxChangePct: 10, maxGonePct: 5 },
});
