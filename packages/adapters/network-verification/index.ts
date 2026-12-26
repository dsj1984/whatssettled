import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const RESULTS = 'https://github.com/VNN-COMP/vnncomp2026_results';
const REPORT = 'https://arxiv.org/abs/2611.24114';

const benchmarkSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().endsWith('?'),
  /** What the networks do and what was checked, in our words. */
  about: z.string().endsWith('.'),
  subfield: z.string(),
  holds: z.int().min(0),
  fails: z.int().min(0),
  undecided: z.int().min(0),
  /** How the cases were picked, where that says as much as the result. */
  note: z.string().endsWith('.').optional(),
});
const fieldsSchema = benchmarkSchema.omit({ id: true, title: true });
const readFile = (item: RawItem) => z.array(benchmarkSchema).parse(JSON.parse(item.body));

/**
 * Programs that prove what a neural network can never do, or find a case where it does. A set of
 * such cases has one page. Sets are left out whose answers were known before, or that only test
 * the programs.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    readFile(item).map(({ id, title, ...fields }) => ({
      native_id: id,
      url: RESULTS,
      title,
      fields,
    })),

  emit(record) {
    const { about, subfield, holds, fails, undecided, note } = fieldsSchema.parse(record.fields);
    const all = holds + fails + undecided;
    return listedFacts({
      key: `network-check:${record.native_id}`,
      title: record.title ?? record.native_id,
      label: 'The question',
      question: about,
      subfield,
      tier: 'empirical',
      value: undecided === 0 ? 'solved_unspecified' : 'partly_settled',
      word: `${holds} of ${all} cases proved safe, ${fails} shown to fail`,
      url: record.url,
      article: REPORT,
      on: '2026-11-18',
      facts: [
        { name: 'Proved safe', value: `${holds} of ${all} cases` },
        { name: 'Shown to fail', value: `${fails} of ${all} cases, each with an example` },
        ...(undecided > 0
          ? [{ name: 'No answer in time', value: `${undecided} of ${all} cases` }]
          : []),
        ...(note ? [{ name: 'How the cases were picked', value: note }] : []),
        {
          name: 'Who checked',
          value: 'Up to 13 programs, in the competition of 2026',
          url: REPORT,
        },
      ],
    });
  },

  shapeOf: readFile,
  guards: { minRecords: 15, maxChangePct: 20, maxGonePct: 10 },
});
