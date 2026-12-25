import path from 'node:path';
import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { placeOfSubfield } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const reportSchema = z.strictObject({
  title: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  url: z.url({ protocol: /^https$/, hostname: /^science\.osti\.gov$/ }),
  topic: z.string().min(1),
  subfield: z.string(),
  /** By their place in our copy, which is part of the key of a page. Never renumber them. */
  questions: z.record(z.string().regex(/^\d+$/), z.string().endsWith('?')),
});

const fieldsSchema = z.object({
  report: z.string(),
  subfield: z.string(),
  topic: z.string(),
  year: z.string(),
});

const reportOf = (item: RawItem) => reportSchema.parse(JSON.parse(item.body));

/**
 * The key questions of workshops that the department held to find out what research energy
 * needs, in its words. A subject before a colon is ours, and words in square brackets
 * replace an abbreviation.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const id = path.basename(item.name, '.json');
    const { questions, title: report, url, ...about } = reportOf(item);
    return Object.entries(questions).map(([place, title]) => ({
      native_id: `${id}-${place}`,
      url,
      title,
      fields: { ...about, report },
    }));
  },

  emit(record) {
    const { report, subfield, topic, year } = fieldsSchema.parse(record.fields);
    const place = placeOfSubfield(subfield);
    if (!place) throw new Error(`There is no subfield ${subfield}`);
    return listedFacts({
      key: `doe-question:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield,
      tier: place.tier,
      value: 'stated_open',
      word: 'Key question',
      url: record.url,
      article: record.url,
      saidBy: {
        id: 'us-department-of-energy',
        name: 'the US Department of Energy',
        kind: 'organization',
      },
      facts: [
        { name: 'Subject', value: topic },
        { name: 'Listed in', value: `${report} (${year})`, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [reportOf(item)],
  guards: { minRecords: 50, maxChangePct: 5, maxGonePct: 5 },
});
