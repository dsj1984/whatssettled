import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const listSchema = z.object({
  numberMatched: z.int(),
  features: z.array(
    z.object({
      properties: z.object({
        Volcano_Number: z.int(),
        Volcano_Name: z.string().min(1),
        Country: z.string().min(1),
        Primary_Volcano_Type: z.string().nullable(),
        Evidence_Category: z.string(),
        Last_Eruption_Year: z.int().nullable(),
      }),
    }),
  ),
});

/** Whether the program holds that the volcano erupted in the past 11,700 years. */
const EVIDENCE = {
  'Eruption Observed': 'confirmed',
  'Eruption Dated': 'confirmed',
  'Evidence Credible': 'candidate',
  'Unrest / Holocene': 'candidate',
  'Evidence Uncertain': 'stated_open',
} as const;

const fieldsSchema = z.object({
  evidence: z.string(),
  country: z.string(),
  type: z.string().nullable(),
  last_eruption: z.int().nullable(),
});

function volcanoesIn(item: RawItem) {
  const { numberMatched, features } = listSchema.parse(JSON.parse(item.body));
  if (features.length !== numberMatched) {
    throw new Error(`The program sent ${features.length} of ${numberMatched} volcanoes`);
  }
  return features.map(({ properties }) => properties);
}

/** "Azul, Cerro" is "Cerro Azul" in an alphabetical list. */
const inOrder = (name: string) => name.replace(/^([^,]+), ([^,]+)$/, '$2 $1');

const yearText = (year: number) => (year < 0 ? `${-year} BC` : `AD ${year}`);

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    volcanoesIn(item).map((volcano) => ({
      native_id: String(volcano.Volcano_Number),
      url: `https://volcano.si.edu/volcano.cfm?vn=${volcano.Volcano_Number}`,
      title: inOrder(volcano.Volcano_Name),
      fields: {
        evidence: volcano.Evidence_Category,
        country: volcano.Country,
        type: volcano.Primary_Volcano_Type,
        last_eruption: volcano.Last_Eruption_Year,
      },
    })),

  emit(record) {
    const { evidence, country, type, last_eruption } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    // Some lie under the sea, and "France - claimed by Vanuatu" is too much for a title.
    const place = /^Undersea| - /.test(country) ? '' : ` (${country})`;
    return listedFacts({
      key: `volcano:${record.native_id}`,
      title: `Has ${name}${place} erupted in the past 11,700 years?`,
      names: [name],
      label: 'The volcano',
      question: `Has the volcano ${name} erupted since the last ice age ended, about 11,700 years ago?`,
      subfield: '1907',
      tier: 'empirical',
      value: readStatus(EVIDENCE, evidence),
      word: evidence,
      url: record.url,
      article: record.url,
      // Somebody saw it erupt, so there was never a question to ask.
      opens: evidence !== 'Eruption Observed',
      facts: [
        { name: 'Country', value: country },
        ...(type ? [{ name: 'Type', value: type }] : []),
        ...(last_eruption === null
          ? []
          : [{ name: 'Last known eruption', value: yearText(last_eruption) }]),
      ],
    });
  },

  shapeOf: volcanoesIn,
  guards: { minRecords: 1000, maxChangePct: 5, maxGonePct: 5 },
});
