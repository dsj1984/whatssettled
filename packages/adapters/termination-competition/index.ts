import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const RESULTS = 'https://doi.org/10.5281/zenodo.17076326';

/** How a kind of system is called, and how it works. */
const KINDS: Readonly<Record<string, readonly [name: string, about: string]>> = {
  Higher_Order_Rewriting: [
    'higher-order rewriting systems',
    'Each replaces pieces of a formula by fixed rules, and the formulas may hold functions.',
  ],
  SRS_Relative: [
    'relative string rewriting systems',
    'Each replaces pieces of a text by fixed rules. Some rules are free, and the question is whether the others can be used without end.',
  ],
  SRS_Standard: [
    'string rewriting systems',
    'Each is a tiny program that replaces pieces of a text by fixed rules.',
  ],
  TRS_Conditional: [
    'conditional rewriting systems',
    'Each replaces pieces of a formula by fixed rules, and a rule may have a condition.',
  ],
  TRS_Contextsensitive: [
    'context-sensitive rewriting systems',
    'Each replaces pieces of a formula by fixed rules, but only in some places.',
  ],
  TRS_Equational: [
    'equational rewriting systems',
    'Each replaces pieces of a formula by fixed rules, and some sums may be put in any order.',
  ],
  TRS_Innermost: [
    'innermost rewriting systems',
    'Each replaces pieces of a formula by fixed rules, always the innermost piece first.',
  ],
  TRS_Outermost: [
    'outermost rewriting systems',
    'Each replaces pieces of a formula by fixed rules, always the outermost piece first.',
  ],
  TRS_Relative: [
    'relative term rewriting systems',
    'Each replaces pieces of a formula by fixed rules. Some rules are free, and the question is whether the others can be used without end.',
  ],
  TRS_Standard: [
    'term rewriting systems',
    'Each is a tiny program that replaces pieces of a formula by fixed rules.',
  ],
};

const names = z.array(z.string().min(1));
const answersSchema = z.strictObject({
  stops: names,
  runsOn: names,
  stopsUnchecked: names,
  runsOnUnchecked: names,
  unanswered: names,
});
const fileSchema = z.strictObject({
  category: z.string().refine((category) => category in KINDS),
  collections: z.array(answersSchema.extend({ name: z.string().min(1) })),
});
const fieldsSchema = z.object({ category: z.string(), answers: answersSchema });

/** In the order of the page. */
const LISTS: readonly (readonly [keyof z.infer<typeof answersSchema>, string])[] = [
  ['stops', 'Always stop, with a checked proof'],
  ['runsOn', 'Can run forever, with a checked proof'],
  ['stopsUnchecked', 'Always stop, according to a program whose proof was not checked'],
  ['runsOnUnchecked', 'Can run forever, according to a program whose proof was not checked'],
  ['unanswered', 'No answer within a minute'],
];

const readFile = (item: RawItem) => fileSchema.parse(JSON.parse(item.body));

/**
 * Programs that prove whether small programs always stop, set on the same test cases once a year.
 * No method can tell this for every program. A second program checks some of the proofs. Each
 * collection of test cases has a page, and the cases are listed on it.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { category, collections } = readFile(item);
    return collections.map(({ name, ...answers }) => ({
      native_id: `${category}/${name}`,
      url: RESULTS,
      title: name.replaceAll('_', ' '),
      fields: { category, answers },
    }));
  },

  emit(record) {
    const { category, answers } = fieldsSchema.parse(record.fields);
    const [kind, about] = KINDS[category] ?? [];
    if (!kind || !about) throw new Error(`${category} has no words of ours`);
    const all = Object.values(answers).flat().length;
    const checked = answers.stops.length + answers.runsOn.length;
    return listedFacts({
      key: `stopping:${record.native_id}`,
      title: `Do the “${record.title}” ${kind} always stop?`,
      names: [record.native_id.replace(/^.*\//, '')],
      label: 'The question',
      question: `${about} Does each of the ${all} systems in this collection stop, whatever it starts with?`,
      subfield: 'own:software-verification',
      tier: 'formal',
      value: checked === all ? 'solved_unspecified' : 'partly_settled',
      word: `${checked} of ${all} answered with a checked proof`,
      url: record.url,
      article: 'https://termination-portal.org/wiki/Termination_Competition_2025',
      on: '2025-09-08',
      topic: {
        title: 'The answer for each system',
        note: 'From the Termination Competition 2025, where each program had one minute for each system. A system without an answer there may have one elsewhere, such as a proof by hand.',
        base: `https://github.com/TermCOMP/TPDB-ARI/blob/master/${record.native_id}/`,
        lists: LISTS.flatMap(([key, name]) => {
          const entries = answers[key].map((system) => ({
            name: system,
            at: `${encodeURIComponent(system)}.ari`,
          }));
          return entries.length > 0 ? [{ name: `${name}: ${entries.length}`, entries }] : [];
        }),
      },
    });
  },

  shapeOf: (item) => readFile(item).collections,
  guards: { minRecords: 80, maxChangePct: 20, maxGonePct: 5 },
});
