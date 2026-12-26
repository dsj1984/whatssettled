import { placeOfCode, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the readers of papers that list open questions share: one file for each paper. */

const paperSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  title: z.string().min(1),
  authors: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  /** The day it came out, where the paper gives one. */
  published: z.iso.date().nullable(),
  license: z.string().regex(/^CC-BY-\d\.\d$/),
  /** What the paper calls its questions. Needed for those without a quote below. */
  word: z.string().min(1).optional(),
  topic: z.string().min(1),
  subfield: z.string(),
  /** The questions that belong to another subfield than the rest, by their place. */
  elsewhere: z.record(z.string(), z.string()).default({}),
  /** By their place in the paper, which is part of the key of a page. Never renumber them. */
  questions: z.record(z.string().regex(/^[a-z]*\d*$/), z.string().endsWith('?')),
  /** For questions in our words, by their place: the sentence that calls it open, and the part that says so. */
  quotes: z
    .record(z.string(), z.strictObject({ quote: z.string().min(1), word: z.string().min(1) }))
    .default({}),
});

const fieldsSchema = z.object({
  authors: z.string(),
  doi: z.string(),
  paper: z.string(),
  published: z.string().nullable(),
  quote: z.string().optional(),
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

/** The classes of mathematics have no number at OpenAlex, and all of them are formal. */
function tierOf(subfield: string) {
  if (subfield.startsWith('msc:')) return 'formal';
  const place = placeOfCode(subfield);
  if (!place) throw new Error(`There is no subfield ${subfield}`);
  return place.tier;
}

export interface QuestionPapers extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
}

/** An adapter for papers copied into this repository. That a paper lists a question is the verdict. */
export function defineQuestionPapers({ keyPrefix, ...source }: QuestionPapers) {
  return defineAdapter({
    ...source,

    parse(item) {
      const id = idOf(item.name);
      const { questions, title: paper, license: _, elsewhere, quotes, ...about } = paperOf(item);
      return Object.entries(questions).map(([place, title]) => {
        const said = quotes[place];
        if (said && !said.quote.includes(said.word)) {
          throw new Error(`${id}-${place} does not say "${said.word}"`);
        }
        const word = said?.word ?? about.word;
        if (!word) throw new Error(`${id}-${place} has no word that calls it open`);
        const subfield = elsewhere[place] ?? about.subfield;
        return {
          native_id: `${id}-${place}`,
          url: `https://doi.org/${about.doi}`,
          title,
          fields: { ...about, subfield, paper, word, ...(said && { quote: said.quote }) },
        };
      });
    },

    emit(record) {
      const { authors, doi, paper, published, quote, subfield, topic, word, year } =
        fieldsSchema.parse(record.fields);
      return listedFacts({
        key: `${keyPrefix}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The question',
        question: null,
        subfield,
        tier: tierOf(subfield),
        value: 'stated_open',
        word,
        url: record.url,
        article: record.url,
        on: published,
        saidBy: {
          id: `authors-of-${slugify(doi)}`,
          name: `${authors} (${year})`,
          kind: 'team',
        },
        facts: [
          { name: 'Subject', value: topic },
          ...(quote ? [{ name: 'In the paper’s words', value: quote }] : []),
          { name: 'Listed in', value: paper, url: record.url },
        ],
      });
    },

    shapeOf: (item) => [paperOf(item)],
  });
}
