import { defineAdapter, listedFacts } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, TABLE } from './manifest.ts';

const nuclideSchema = z.object({
  nuclide: z.string().min(1),
  symbol: z.string().regex(/^[A-Z][a-z]?-\d+$/),
  element: z.string().min(1),
  /** The share of the element in nature, in percent, with the error in its last digits. */
  abundance: z.string(),
  /** Null when nobody has seen it decay. */
  half_life: z.string().nullable(),
  /** The ways in which it decays, or could. */
  decay: z.array(z.string()),
});
const listSchema = z.object({ nuclides: z.array(nuclideSchema) });

const either = new Intl.ListFormat('en', { type: 'disjunction' });

/** Atoms that count as stable although theory lets them decay, and those caught decaying. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    listSchema.parse(JSON.parse(item.body)).nuclides.map((fields) => ({
      native_id: fields.symbol.toLowerCase(),
      url: TABLE,
      title: `Is ${fields.nuclide} radioactive?`,
      fields,
    })),

  emit(record) {
    const { nuclide, symbol, abundance, half_life, decay } = nuclideSchema.parse(record.fields);
    const ways = decay.length > 0 ? either.format(decay) : null;
    return listedFacts({
      key: `nuclide-decay:${record.native_id}`,
      title: record.title ?? nuclide,
      names: [nuclide, symbol],
      label: 'The question',
      question: null,
      // Nuclear and high energy physics.
      subfield: '3106',
      tier: 'empirical',
      value: half_life ? 'confirmed' : 'stated_open',
      word: half_life
        ? `half-life ${half_life}`
        : 'listed as stable, with a decay that is possible and was never seen',
      url: record.url,
      article: record.url,
      on: '2021-03-01',
      facts: [
        ...(half_life
          ? [
              {
                name: 'The answer',
                value: `Yes, but very slowly. Half of it decays in about ${half_life}`,
              },
            ]
          : []),
        ...(ways
          ? [{ name: half_life ? 'How it decays' : 'How it could decay', value: ways }]
          : []),
        {
          name: 'Share of the element in nature',
          value: `${abundance.replace(/\(.*$/, '')}%`,
        },
      ],
    });
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)).nuclides.slice(0, 20),
  guards: { minRecords: 80, maxChangePct: 20, maxGonePct: 5 },
});
