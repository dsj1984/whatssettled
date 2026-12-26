import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const quantitySchema = z.strictObject({
  /** The question, in our words. */
  title: z.string().endsWith('?'),
  quantity: z.string().min(1),
  average: z.string().min(1),
  /** By how much the authors widened the error, because the measurements lie too far apart. */
  scale: z.number().min(1.9),
  /** How many measurements are in the average, and from when. */
  measurements: z.number().int().positive().optional(),
  years: z.string().min(1).optional(),
  lowest: z.string().min(1).optional(),
  highest: z.string().min(1).optional(),
});

const listSchema = z.strictObject({
  edition: z.string().regex(/^\d{4}$/),
  /** By the name the authors give each quantity, which is part of the key of a page. */
  quantities: z.record(z.string().regex(/^[a-z]\d{3}[a-z\d]+(?:-plus|-minus)?$/), quantitySchema),
});

const fieldsSchema = quantitySchema.omit({ title: true }).extend({ edition: z.string() });

/** Nuclear and high energy physics, in the numbers of OpenAlex. */
const SUBFIELD = '3106';

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

const nodeOf = (id: string) => id.replace('-plus', '+').replace('-minus', '-').toUpperCase();

const fact = (name: string, value: string | number | undefined) =>
  value === undefined ? [] : [{ name, value: String(value) }];

/**
 * Properties of particles that experiments do not agree on. The Particle Data Group averages the
 * measurements of each, and widens the error when they lie further apart than their own errors
 * allow. The list has those in its summary tables where it had to about double the error or more.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { edition, quantities } = listOf(item);
    return Object.entries(quantities).map(([id, { title, ...quantity }]) => ({
      native_id: id,
      url: `https://pdglive.lbl.gov/DataBlock.action?node=${encodeURIComponent(nodeOf(id))}`,
      title,
      fields: { ...quantity, edition },
    }));
  },

  emit(record) {
    const found = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `particle-measurement:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield: SUBFIELD,
      tier: 'empirical',
      value: 'mixed',
      word: `Error includes scale factor of ${found.scale.toFixed(1)}`,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'What is measured', value: found.quantity },
        { name: 'Average', value: found.average },
        {
          name: 'How far apart they are',
          value: `The error of the average had to be made ${found.scale.toFixed(1)} times as large`,
        },
        ...fact('Lowest result', found.lowest),
        ...fact('Highest result', found.highest),
        ...fact('Measurements in the average', found.measurements),
        ...fact('Published', found.years),
        { name: 'Edition', value: found.edition },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 50, maxChangePct: 10, maxGonePct: 5 },
});
