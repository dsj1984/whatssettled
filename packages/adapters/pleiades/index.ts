import { defineAdapter, listedFacts, parseCsv, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { isLost, questionAbout } from './places.ts';

const rowSchema = z.object({
  id: z.string().regex(/^\d+$/),
  title: z.string(),
  description: z.string(),
  featureTypes: z.string(),
  locationPrecision: z.string(),
});

const fieldsSchema = z.object({ description: z.string() });

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsIn(item).flatMap(({ id, title, description, ...row }) => {
      const types = row.featureTypes.split(',').map((type) => type.trim());
      if (!isLost({ types, description, precision: row.locationPrecision })) return [];
      return [
        {
          native_id: id,
          url: `https://pleiades.stoa.org/places/${id}`,
          title: title.trim(),
          fields: {
            description: description
              .replace(/<[^>]*>/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
          },
        },
      ];
    }),

  emit(record) {
    const { description } = fieldsSchema.parse(record.fields);
    const { title, name } = questionAbout(record.title ?? '');
    return listedFacts({
      key: `ancient-place:${record.native_id}`,
      title,
      names: [name],
      label: 'The place',
      question: null,
      subfield: '1204',
      tier: 'interpretive',
      value: 'stated_open',
      word: 'unlocated',
      url: record.url,
      article: record.url,
      facts: [{ name: 'What Pleiades says', value: description }],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 250, maxChangePct: 10, maxGonePct: 10 },
});
