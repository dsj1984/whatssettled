import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const paintingSchema = z.strictObject({
  /** The museum and its number for the painting. Part of the key of a page. */
  id: z.string().regex(/^(?:met|nga)-\d+$/),
  url: z.url({ protocol: /^https$/ }),
  title: z.string().endsWith('?'),
  museum: z.string().min(1),
  number: z.string().min(1),
  painting: z.string().min(1),
  painter: z.string().min(1),
  /** What the museum writes before the name of the painter. */
  word: z.string().min(1),
  date: z.string().min(1).optional(),
  culture: z.string().min(1).optional(),
  /** Who the museum names today, when it has replaced the name of the painter. */
  now: z.string().min(1).optional(),
});
const listSchema = z.array(paintingSchema);
const fieldsSchema = paintingSchema.omit({ id: true, url: true, title: true });

/** A museum that knows the painter gives the name alone. */
const WORDS = {
  'Attributed to': 'stated_open',
  'Traditionally attributed to': 'stated_open',
  Possibly: 'stated_open',
  Probably: 'stated_open',
  // The museum has taken the name away again, so its answer is no.
  'Formerly attributed to': 'solved_unspecified',
  'Now given to': 'solved_unspecified',
} as const;

/** Works of art whose maker a museum is not sure of, or no longer believes in. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: (item) =>
    listSchema
      .parse(JSON.parse(item.body))
      .map(({ id, url, title, ...fields }) => ({ native_id: id, url, title, fields })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { museum, number, painting, painter, word, date, culture, now } = fields;
    const work = now ? 'work' : 'painting';
    const value = readStatus(WORDS, word);
    const written = `${word} ${now ?? painter}`;
    return listedFacts({
      key: `painting:${record.native_id}`,
      title: record.title ?? painting,
      names: [painting],
      label: `The ${work}`,
      question:
        value === 'stated_open'
          ? `The museum gives this painting to ${painter}, but not with certainty.`
          : `The museum once gave this ${work} to ${painter}. ${now ? `It now gives it to ${now}.` : 'It no longer does.'}`,
      subfield: '1213',
      tier: 'interpretive',
      value,
      word: written,
      url: record.url,
      article: record.url,
      facts: [
        ...(now
          ? [
              { name: 'Named by the museum today', value: now },
              { name: 'Named before', value: painter },
            ]
          : [{ name: 'What the museum writes', value: written }]),
        { name: 'Museum', value: museum },
        ...(date ? [{ name: 'Date', value: date }] : []),
        ...(culture ? [{ name: 'Culture', value: culture }] : []),
        { name: 'Number in the collection', value: number },
      ],
    });
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)),
  guards: { minRecords: 540, maxChangePct: 10, maxGonePct: 5 },
});
