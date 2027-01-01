import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { statementTopic } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsShape = {
  question: z.string().endsWith('?'),
  subfields: z.array(z.string().regex(/^msc:\d{2}$/)).min(1),
  status: z.string(),
  /** The day of the award. */
  on: z.iso.date().nullable(),
  word: z.string().min(1),
  facts: z.array(z.strictObject({ name: z.string().min(1), value: z.string().min(1) })),
  topic: statementTopic.optional(),
};
const fieldsSchema = z.object(fieldsShape);
const entrySchema = z.strictObject({
  ...fieldsShape,
  /** Part of the key of its page: never change it. */
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
});

const STATUS = { proved: 'proved', open: 'stated_open', partly_settled: 'partly_settled' } as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return z
      .array(entrySchema)
      .parse(JSON.parse(item.body))
      .map(({ id, title, url, ...fields }) => ({ native_id: id, url, title, fields }));
  },

  emit(record) {
    const { question, subfields, status, on, word, facts, topic } = fieldsSchema.parse(
      record.fields,
    );
    const [subfield, ...also] = subfields;
    if (!subfield) throw new Error(`${record.native_id} has no subfield`);
    return listedFacts({
      key: `prize:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question,
      subfield,
      also,
      tier: 'formal',
      value: readStatus(STATUS, status),
      word,
      url: record.url,
      article: record.url,
      on,
      facts: facts.map((fact) => ({ ...fact, url: record.url })),
      ...(topic && { topic }),
    });
  },

  shapeOf: (item) => adapter.parse(item).map(({ fields }) => fields),

  guards: { minRecords: 5, maxChangePct: 20, maxGonePct: 5 },
});
