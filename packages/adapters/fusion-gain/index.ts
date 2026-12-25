import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const shotSchema = z.strictObject({
  /** Energy out of the fuel, divided by the energy that was sent in to heat it. */
  gain: z.number().positive(),
  date: z.iso.date(),
});

const waySchema = shotSchema.extend({
  experiment: z.string().min(1),
  /** The first experiment that gave more than went in. Null while none has. */
  first: shotSchema.nullable(),
});

/** The ways of making fusion for which the paper lists a measured gain, in our words. */
const TITLES = {
  'laser-indirect-drive':
    'Can fusion driven by X-rays from a laser-heated container give off more energy than the laser delivers?',
  'laser-direct-drive':
    'Can fusion driven by laser light shining straight on the fuel give off more energy than the laser delivers?',
  tokamak:
    'Can fusion in a tokamak, a ring-shaped magnetic trap, give off more energy than is sent in to heat it?',
} as const;

const paperSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  published: z.iso.date(),
  /** The best result of each way. The names are part of the keys of pages. */
  ways: z.record(z.enum(['laser-indirect-drive', 'laser-direct-drive', 'tokamak']), waySchema),
});

const fieldsSchema = waySchema.extend({ published: z.string() });

const paperOf = (item: RawItem) => paperSchema.parse(JSON.parse(item.body));

/** Whether an experiment got more fusion energy out than went in, by the way it works. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { doi, published, ways } = paperOf(item);
    return Object.entries(ways).map(([way, result]) => ({
      native_id: way,
      url: `https://doi.org/${doi}`,
      title: TITLES[way as keyof typeof ways],
      fields: { ...result, published },
    }));
  },

  emit(record) {
    const { date, experiment, first, gain, published } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `fusion-gain:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield: 'own:plasma',
      tier: 'empirical',
      value: gain > 1 ? 'confirmed' : 'stated_open',
      word: `highest gain ${gain}`,
      url: record.url,
      article: record.url,
      on: published,
      saidBy: { id: 'wurzel-and-hsu-2025', name: 'Wurzel and Hsu (2025)', kind: 'team' },
      facts: [
        { name: 'Best so far', value: `${gain} times the energy sent in` },
        { name: 'Experiment', value: `${experiment}, ${date}` },
        ...(first ? [{ name: 'First above 1', value: `${first.gain} times, ${first.date}` }] : []),
        {
          name: 'Not counted',
          value: 'The electricity that the machine used, which is far more than it sent in',
        },
      ],
    });
  },

  shapeOf: (item) => [paperOf(item)],
  guards: { minRecords: 3, maxChangePct: 5, maxGonePct: 5 },
});
