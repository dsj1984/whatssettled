import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { placeOfSubfield, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const paperSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  title: z.string().min(1),
  authors: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  /** The day it came out, where the paper gives one. */
  published: z.iso.date().nullable(),
  license: z.string().regex(/^CC-BY-\d\.\d$/),
  /** What the title of the paper calls its questions. */
  word: z.string().min(1),
  topic: z.string().min(1),
  subfield: z.string(),
  /** By their place in the list, which is part of the key of a page. Never renumber them. */
  questions: z.record(z.string().regex(/^\d+$/), z.string().endsWith('?')),
});

const fieldsSchema = z.object({
  authors: z.string(),
  doi: z.string(),
  paper: z.string(),
  published: z.string().nullable(),
  subfield: z.string(),
  topic: z.string(),
  word: z.string(),
  year: z.string(),
});

const paperOf = (item: RawItem) => paperSchema.parse(JSON.parse(item.body));

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const id = /PMC\d+|arXiv-\d+\.\d+/.exec(item.name)?.[0];
    if (!id) throw new Error(`${item.name} does not start with the number of a paper`);
    const { questions, title: paper, license: _, ...about } = paperOf(item);
    return Object.entries(questions).map(([place, title]) => ({
      native_id: `${id}-${place}`,
      url: `https://doi.org/${about.doi}`,
      title,
      fields: { ...about, paper },
    }));
  },

  emit(record) {
    const { authors, doi, paper, published, subfield, topic, word, year } = fieldsSchema.parse(
      record.fields,
    );
    const place = placeOfSubfield(subfield);
    if (!place) throw new Error(`There is no subfield ${subfield}`);
    const by = `${authors} (${year})`;
    return listedFacts({
      key: `priority:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield,
      tier: place.tier,
      value: 'stated_open',
      word,
      url: record.url,
      article: record.url,
      on: published,
      saidBy: { id: `authors-of-${slugify(doi)}`, name: by, kind: 'team' },
      facts: [
        { name: 'Subject', value: topic },
        { name: 'Listed in', value: paper, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [paperOf(item)],
  guards: { minRecords: 1300, maxChangePct: 5, maxGonePct: 5 },
});
