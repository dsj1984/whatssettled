import { bestSolutionFacts, defineAdapter, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { FAMILIES } from './families.ts';
import { manifest } from './manifest.ts';

const layoutSchema = z.strictObject({
  name: z.string().regex(/^[A-Z][a-z]+\d+[a-z]*$/),
  size: z.int().positive(),
  /** The lowest cost found. */
  best: z.int().nonnegative(),
  /** "OPT", or a short name of the method that found it. */
  word: z.string().min(1),
  proved: z.boolean(),
  /** The cost that nothing can go below, where the two do not meet. */
  bound: z.int().nonnegative().nullable(),
});
const fieldsSchema = layoutSchema.omit({ name: true }).extend({ family: z.string() });

const layoutsIn = (item: RawItem) => z.array(layoutSchema).parse(JSON.parse(item.body));
const cost = (amount: number) => amount.toLocaleString('en-US');

/** Who goes where. The cost of a pair is its distance times how much passes between the two. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    layoutsIn(item).map(({ name, ...layout }) => ({
      native_id: name.toLowerCase(),
      url: 'https://coral.ise.lehigh.edu/data-sets/qaplib/qaplib-problem-instances-and-solutions/',
      title: name,
      fields: { ...layout, family: /^[A-Za-z]+?(?=\d)/.exec(name)?.[0] ?? '' },
    })),

  emit(record) {
    const { size, best, word, proved, bound, family } = fieldsSchema.parse(record.fields);
    const about = FAMILIES[family];
    if (!about) throw new Error(`Nothing is known about the problems named "${family}"`);
    const name = record.title ?? record.native_id;
    return bestSolutionFacts({
      key: `layout:${record.native_id}`,
      title: `${about.title(size)} in “${name}”?`,
      names: [name, 'quadratic assignment problem'],
      question: `${about.about} The cost of a pair is its distance times how much passes between the two, and the sum over all pairs should be as low as possible. This is one case of the quadratic assignment problem.`,
      subfield: 'msc:90',
      isSolved: proved,
      isOldList: true,
      word,
      url: record.url,
      answer: proved ? `A cost of ${cost(best)}. Nothing is cheaper` : `A cost of ${cost(best)}`,
      facts: [
        ...(bound === null ? [] : [{ name: 'What nothing can beat', value: cost(bound) }]),
        { name: 'Things to place', value: String(size) },
      ],
    });
  },

  shapeOf: layoutsIn,
  guards: { minRecords: 134, maxChangePct: 20, maxGonePct: 5 },
});
