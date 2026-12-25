import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const ruleSchema = z.strictObject({
  /** The part that was tested, as a question in our words. */
  title: z.string().endsWith('?'),
  /** The whole claim, as the study quotes it. */
  claim: z.string().min(1),
  /** The part that was tested, in the shorthand of the study. */
  tested: z.string().includes('⇒'),
  by: z.string().min(1),
  /** How many languages were compared. */
  languages: z.number().int().positive(),
  /** Whether both halves go together, once kinship and contact are allowed for. */
  correlated: z.boolean(),
  /** Whether they also changed together as languages split. */
  changedTogether: z.boolean(),
});

const studySchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  published: z.iso.date(),
  /** By their number in the Universals Archive, which is part of the key of a page. */
  rules: z.record(z.string().regex(/^\d{4}\w*$/), ruleSchema),
});

const fieldsSchema = ruleSchema
  .omit({ title: true, tested: true })
  .extend({ doi: z.string(), published: z.string() });

const studyOf = (item: RawItem) => studySchema.parse(JSON.parse(item.body));

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** Terms that a title cannot do without, explained in our words. */
const TERMS: readonly (readonly [name: string, find: RegExp, meaning: string])[] = [
  ['Postposition', /\bpostpositions?\b/, 'Follows its noun, like “ago” in “two years ago”'],
  ['Preposition', /\bprepositions?\b/, 'Comes before its noun, like “in” in “in the house”'],
  ['Relative clause', /\brelative clauses?\b/, 'Like “that I read” in “the book that I read”'],
  ['Case', /\bcase\b/, 'A form that shows the role of a noun, as “me” does beside “I”'],
  [
    'Classifier',
    /\bclassifiers?\b/,
    'A word needed for counting, like “sheets” in “two sheets of paper”',
  ],
  [
    'Ergative',
    /\bergative\b/i,
    'The subject of “she slept” is marked like the object of “I saw her”, and not like other subjects',
  ],
  ['Accusative', /\baccusative\b/, 'All subjects are marked alike, and objects differently'],
];

const termsIn = (title: string) =>
  TERMS.filter(([, find]) => find.test(title)).map(([name, , value]) => ({ name, value }));

/**
 * Rules that linguists proposed for the grammar of all languages, and what became of each when
 * it was tested on up to 2,226 languages. The study counts a rule as supported when it passes
 * both of its tests. One that passes a single test is mixed here.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { doi, published, rules } = studyOf(item);
    return Object.entries(rules).map(([number, { title, tested: _, ...rule }]) => ({
      native_id: number,
      url: `https://doi.org/${doi}`,
      title,
      fields: { ...rule, doi, published },
    }));
  },

  emit(record) {
    const { by, changedTogether, claim, correlated, languages, published } = fieldsSchema.parse(
      record.fields,
    );
    const passed = Number(correlated) + Number(changedTogether);
    return listedFacts({
      key: `grammar-rule:${record.native_id}`,
      title: record.title ?? '',
      label: 'The proposed rule',
      question: null,
      subfield: 'own:grammar',
      tier: 'empirical',
      value: passed === 2 ? 'confirmed' : passed === 1 ? 'mixed' : 'not_replicated',
      word: ['not supported', 'supported by one of two tests', 'supported'][passed] ?? '',
      url: record.url,
      article: record.url,
      on: published,
      saidBy: { id: 'authors-of-verkerk-2025', name: 'Verkerk et al. (2025)', kind: 'team' },
      facts: [
        { name: 'The whole claim', value: claim },
        { name: 'Proposed by', value: by },
        { name: 'Languages compared', value: languages.toLocaleString('en-US') },
        { name: 'Found together more than by chance', value: yesNo(correlated) },
        { name: 'Changed together over time', value: yesNo(changedTogether) },
        ...termsIn(record.title ?? ''),
      ],
    });
  },

  shapeOf: (item) => [studyOf(item)],
  guards: { minRecords: 150, maxChangePct: 5, maxGonePct: 5 },
});
