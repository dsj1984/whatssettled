import { defineAdapter, listedFacts } from '@whatssettled/adapter-kit';
import { placeOfSubfield, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { plainQuestion, standsAlone, subfieldOf } from './questions.ts';

const pageSchema = z.object({
  data: z.array(
    z.object({
      questionId: z.int(),
      url: z.url({ protocol: /^https$/, hostname: /^ari\.org\.uk$/ }),
      question: z.string(),
      /** Set when the paper that asked has run out or was replaced. */
      isArchived: z.boolean(),
      department: z.string().min(1),
      publicationDate: z.string().nullish(),
    }),
  ),
});

/** A few offices never took down what they asked before then. */
const SINCE = '2023';

/** The names behind the abbreviations of the list. */
const OFFICES: Readonly<Record<string, string>> = {
  HMRC: 'HM Revenue and Customs',
  HMT: 'HM Treasury',
  MCA: 'Maritime and Coastguard Agency',
  NCA: 'National Crime Agency',
};

const fieldsSchema = z.object({
  department: z.string(),
  published: z.string().nullable(),
  subfield: z.string(),
});

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return pageSchema.parse(JSON.parse(item.body)).data.flatMap((entry) => {
      const title = plainQuestion(entry.question);
      const published = entry.publicationDate?.slice(0, 10) ?? null;
      if (entry.isArchived || published === null || published < SINCE) return [];
      if (!standsAlone(title)) return [];
      const subfield = subfieldOf(title, entry.department);
      if (!subfield) return [];
      return [
        {
          native_id: String(entry.questionId),
          url: entry.url,
          title,
          fields: {
            department: entry.department,
            published,
            subfield,
          },
        },
      ];
    });
  },

  emit(record) {
    const { department, published, subfield } = fieldsSchema.parse(record.fields);
    const name = OFFICES[department] ?? department;
    const place = placeOfSubfield(subfield);
    if (!place) throw new Error(`There is no subfield ${subfield}`);
    return listedFacts({
      key: `uk-question:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield,
      tier: place.tier,
      value: 'stated_open',
      word: 'Areas of Research Interest',
      url: record.url,
      article: record.url,
      on: published,
      saidBy: { id: `uk-${slugify(name)}`, name, kind: 'organization' },
    });
  },

  shapeOf: (item) => pageSchema.parse(JSON.parse(item.body)).data,
  guards: { minRecords: 300, maxChangePct: 20, maxGonePct: 20 },
});
