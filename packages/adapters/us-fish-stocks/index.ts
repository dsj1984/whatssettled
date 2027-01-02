import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest, REPORT } from './manifest.ts';

const ANSWERS = {
  Yes: { value: 'confirmed', answer: 'Yes' },
  No: { value: 'refuted', answer: 'No' },
  'No - Rebuilding': {
    value: 'refuted',
    answer: 'No longer, but the stock has not yet grown back to its target size',
  },
  Unknown: { value: 'stated_open', answer: null },
} as const;

const stockSchema = z.object({
  stock: z.string().min(1),
  plan: z.string().min(1),
  overfished: z.string(),
  overfishing: z.enum(['Yes', 'No', 'Unknown']),
  /** The size of the stock by its target, where the report has one. */
  ratio: z.string(),
});
const listSchema = z.object({ stocks: z.array(stockSchema) });

/** Words that keep their capital at the start of a name. */
const PROPER =
  /^(?:Acadian|Alaska|Aleutian|American|Arctic|Atka|Atlantic|California|Canary|Caribbean|China|Chinook|Coho|Dover|English|Goliath|Greenland|Indo-Pacific|Kamchatka|Nassau|Pacific|Sargassum|Spanish|Warsaw)\b/;

function titleOf(stock: string): string {
  const [name = '', ...places] = stock.split(' - ');
  if (places.length === 0) return `Is the fish stock “${stock}” overfished?`;
  const fish = PROPER.test(name) ? name : `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
  return `Is the stock of ${fish} overfished (${places.join(', ')})?`;
}

/** Whether each stock of fish in US waters is too small, by the yearly report to Congress. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    listSchema.parse(JSON.parse(item.body)).stocks.map((fields) => ({
      native_id: slugify(fields.stock),
      url: REPORT,
      title: titleOf(fields.stock),
      fields,
    })),

  emit(record) {
    const { stock, plan, overfished, overfishing, ratio } = stockSchema.parse(record.fields);
    const { value, answer } = readStatus(ANSWERS, overfished);
    return listedFacts({
      key: `us-fish-stock:${record.native_id}`,
      title: record.title ?? stock,
      names: [stock],
      label: 'The question',
      question: null,
      subfield: 'own:fisheries',
      tier: 'empirical',
      value,
      word: overfished,
      url: record.url,
      article: record.url,
      on: '2025-12-31',
      facts: [
        ...(answer ? [{ name: 'The answer', value: answer }] : []),
        { name: 'As of', value: 'End of 2025' },
        { name: 'Is too much caught each year?', value: overfishing },
        ...(/^\d/.test(ratio)
          ? [{ name: 'Size of the stock, where 1 is the target', value: ratio }]
          : []),
        { name: 'Fishery plan', value: plan },
      ],
    });
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)).stocks.slice(0, 20),
  guards: { minRecords: 480, maxChangePct: 20, maxGonePct: 5 },
});
