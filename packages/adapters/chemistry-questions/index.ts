import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { placeOfCode, slugify } from '@whatssettled/core';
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
  /** What the paper calls its questions, word for word. Needed for those without a word below. */
  word: z.string().min(1).optional(),
  topic: z.string().min(1),
  subfield: z.string(),
  /** By their place in the file, which is part of the key of a page. Never renumber them. */
  questions: z.record(
    z.string().regex(/^\d+$/),
    z.strictObject({
      title: z.string().endsWith('?'),
      /** The sentence that calls it open, where the paper does not word it as a question. */
      quote: z.string().min(1).optional(),
      /** The part of the quote that says so, such as "still under debate". */
      word: z.string().min(1).optional(),
      /** Where it belongs, if not with the rest of the paper. */
      subfield: z.string().optional(),
    }),
  ),
});

const fieldsSchema = z.object({
  authors: z.string(),
  doi: z.string(),
  paper: z.string(),
  published: z.string().nullable(),
  quote: z.string().nullable(),
  subfield: z.string(),
  topic: z.string(),
  word: z.string(),
  year: z.string(),
});

const paperOf = (item: RawItem) => paperSchema.parse(JSON.parse(item.body));

/** The number of the paper at PubMed Central, or its file name where it has none there. */
function idOf(name: string): string {
  const [, id] = /([\w-]+)\.json$/.exec(name) ?? [];
  if (!id) throw new Error(`${name} does not start with the number of a paper`);
  return id;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const id = idOf(item.name);
    const { questions, title: paper, license: _, ...about } = paperOf(item);
    return Object.entries(questions).map(([place, { title, quote, word, subfield }]) => {
      if (word && !quote?.includes(word)) throw new Error(`${id}-${place} does not say "${word}"`);
      const says = word ?? about.word;
      if (!says) throw new Error(`${id}-${place} has no word that calls it open`);
      return {
        native_id: `${id}-${place}`,
        url: `https://doi.org/${about.doi}`,
        title,
        fields: {
          ...about,
          paper,
          quote: quote ?? null,
          subfield: subfield ?? about.subfield,
          word: says,
        },
      };
    });
  },

  emit(record) {
    const { authors, doi, paper, published, quote, subfield, topic, word, year } =
      fieldsSchema.parse(record.fields);
    const place = placeOfCode(subfield);
    if (!place) throw new Error(`There is no subfield ${subfield}`);
    return listedFacts({
      key: `chemistry-question:${record.native_id}`,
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
      saidBy: { id: `authors-of-${slugify(doi)}`, name: `${authors} (${year})`, kind: 'team' },
      facts: [
        { name: 'Subject', value: topic },
        ...(quote ? [{ name: 'In the paper’s words', value: quote }] : []),
        { name: 'Listed in', value: paper, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [paperOf(item)],
  guards: { minRecords: 320, maxChangePct: 10, maxGonePct: 5 },
});
