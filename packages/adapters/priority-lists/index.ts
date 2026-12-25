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
  /** The questions that belong to another subfield than the rest, by their place. */
  elsewhere: z.record(z.string(), z.string()).default({}),
  /** True for a paper that words its questions as things to do, such as "develop a test". */
  tasks: z.boolean().default(false),
  /** By their place in the list, which is part of the key of a page. Never renumber them. */
  questions: z.record(z.string().regex(/^\d+$/), z.string().min(1)),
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
    const { questions, title: paper, license: _, elsewhere, tasks, ...about } = paperOf(item);
    return Object.entries(questions).map(([place, title]) => {
      if (title.endsWith('?') === tasks)
        throw new Error(`${id}-${place} is not worded as a question`);
      return {
        native_id: `${id}-${place}`,
        url: `https://doi.org/${about.doi}`,
        title,
        fields: { ...about, subfield: elsewhere[place] ?? about.subfield, paper },
      };
    });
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
  guards: { minRecords: 1500, maxChangePct: 10, maxGonePct: 5 },
});
