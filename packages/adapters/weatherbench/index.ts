import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The error of the AI model and of the physics-based one, by days ahead. Lower is better. */
const errorsSchema = z.record(
  z.string().regex(/^\d+$/),
  z.tuple([z.number().positive(), z.number().positive()]),
);

/** By the record of the weather that the forecasts were compared with. */
const scoresSchema = z.record(z.string(), errorsSchema);

/** What is forecast, in our words. The names are part of the keys of pages. */
const QUANTITIES = {
  'geopotential-500': 'the pattern of highs and lows 5 km up',
  'temperature-850': 'the temperature 1.5 km up',
  'humidity-700': 'the moisture in the air 3 km up',
  'wind-850': 'the wind speed 1.5 km up',
  'temperature-2m': 'the temperature near the ground',
  'wind-10m': 'the wind speed near the ground',
  'sea-level-pressure': 'the air pressure at sea level',
  'precipitation-24h': 'rain and snow',
} as const;
type Quantity = keyof typeof QUANTITIES;

const testSchema = z.strictObject({
  year: z.string().regex(/^\d{4}$/),
  ai: z.string().min(1),
  physics: z.string().min(1),
  quantities: z.record(z.enum(Object.keys(QUANTITIES) as [Quantity, ...Quantity[]]), scoresSchema),
});

const fieldsSchema = testSchema.omit({ quantities: true }).extend({ scores: scoresSchema });

const testOf = (item: RawItem) => testSchema.parse(JSON.parse(item.body));

/** How much smaller the error of the AI model was, such as "21% smaller error". */
function comparison([ai, physics]: readonly [number, number]): string {
  const percent = Math.round((1 - ai / physics) * 100);
  return `${Math.abs(percent)}% ${percent < 0 ? 'larger' : 'smaller'} error`;
}

/**
 * Whether an AI model forecasts the weather better than the leading physics-based one, for each
 * thing that the test scores. Both give the chances of many outcomes, and the score (CRPS)
 * punishes a forecast that is vague as well as one that is wrong. A yes needs the smaller error
 * for every number of days, against every record of the weather.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { quantities, ...test } = testOf(item);
    return Object.entries(quantities).map(([quantity, scores]) => ({
      native_id: quantity,
      url: manifest.homeUrl,
      title: `Can AI forecast ${QUANTITIES[quantity as Quantity]} better than the leading physics-based model?`,
      fields: { ...test, scores },
    }));
  },

  emit(record) {
    const { ai, physics, scores, year } = fieldsSchema.parse(record.fields);
    const [first = {}] = Object.values(scores);
    const pairs = Object.values(scores).flatMap((errors) => Object.values(errors));
    const wins = pairs.filter(([mine, theirs]) => mine < theirs).length;
    const value = wins === pairs.length ? 'confirmed' : wins > 0 ? 'mixed' : 'not_replicated';
    return listedFacts({
      key: `weather-forecast:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield: '1902',
      tier: 'empirical',
      value,
      word: `lower CRPS in ${wins} of ${pairs.length} comparisons`,
      url: record.url,
      article: record.url,
      saidBy: { id: 'weatherbench', name: 'WeatherBench', kind: 'organization' },
      facts: [
        { name: 'AI model', value: `${ai}, by Google DeepMind` },
        {
          name: 'Physics-based model',
          value: `${physics}, by the European Centre for Medium-Range Weather Forecasts`,
        },
        { name: 'Forecasts for', value: `The whole globe, ${year}` },
        ...Object.entries(first).map(([days, errors]) => ({
          name: `${days} ${days === '1' ? 'day' : 'days'} ahead`,
          value: comparison(errors),
        })),
        { name: 'Compared with', value: Object.keys(scores).join(' and ') },
        { name: 'Who runs the test', value: 'Google, which also made the AI model' },
      ],
    });
  },

  shapeOf: (item) => [testOf(item)],
  guards: { minRecords: 8, maxChangePct: 5, maxGonePct: 5 },
});
