import {
  bestSolutionFacts,
  countOf,
  defineAdapter,
  parseCsv,
  type RawItem,
  readableNumber,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, PROPERTIES, STATUSES } from './manifest.ts';

/**
 * The first word of a line on an instance. It counts as solved when at least three solvers
 * claim that the best solution is found, or that there is none.
 */
const WORDS = {
  '=opt=': { isSolved: true, word: 'optimal' },
  '=inf=': { isSolved: true, word: 'infeasible' },
  '=best=': { isSolved: false, word: 'best known' },
  '=bestdual=': { isSolved: false, word: 'best bound known' },
} as const;

const fieldsSchema = z.object({
  /** What the problem is about, in the words of the library. */
  application: z.string().nullable(),
  /** Its kind of mathematics, such as "MINLP". */
  kind: z.string(),
  status: z.string(),
  /** Null for a problem without a value, which only asks for some solution. */
  sense: z.enum(['min', 'max']).nullable(),
  variables: z.int().positive(),
  constraints: z.int().nonnegative(),
  /** The value of the best solution found. */
  found: z.string().nullable(),
  /** What no solution can beat. */
  bound: z.string().nullable(),
});

/** The first line about each instance, which is the one on solutions where there are two. */
function statusesIn(text: string): Map<string, string> {
  const statuses = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [word, name] = line.trim().split(/\s+/);
    if (word && name && !statuses.has(name)) statuses.set(name, word);
  }
  return statuses;
}

const orNull = (text = '') => (text === '' || /nan|inf/i.test(text) ? null : text);

function instancesIn(item: RawItem) {
  const statuses = statusesIn(item.context.statuses ?? '');
  return parseCsv(item.body.trim(), ';').flatMap((row) => {
    const status = statuses.get(row.name ?? '');
    // Some have neither a solution nor a bound yet, or were added since.
    if (!row.name || !status) return [];
    return [
      {
        name: row.name,
        fields: {
          application: orNull(row.application),
          kind: row.probtype ?? '',
          status,
          sense: row.objsense || null,
          variables: Number(row.nvars),
          constraints: Number(row.ncons),
          found: orNull(row.primalbound),
          bound: orNull(row.dualbound),
        },
      },
    ];
  });
}

/** Planning problems whose costs or conditions follow curves, such as those of pipes and power. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  async *fetch({ http }) {
    const statuses = (await http.get(STATUSES)).body;
    const { body } = await http.get(PROPERTIES);
    yield { name: 'instancedata.csv', url: PROPERTIES, body, context: { statuses } };
  },

  parse: (item) =>
    instancesIn(item).map(({ name, fields }) => ({
      native_id: name,
      url: `https://www.minlplib.org/${encodeURIComponent(name)}.html`,
      title: name,
      fields,
    })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { application, status, sense, variables, constraints, found, bound } = fields;
    const { isSolved, word } = readStatus(WORDS, status);
    const name = record.native_id;
    const about = application ? ` (${application})` : '';
    const size = `${countOf(variables, 'number')} to choose and ${countOf(constraints, 'condition')} to meet`;
    const asks = sense
      ? `Which choice gives the ${sense === 'min' ? 'lowest' : 'highest'} value?`
      : 'Is there a choice that meets them all?';
    const answer =
      word === 'infeasible'
        ? 'No plan meets all the conditions'
        : found && `A plan with the value ${readableNumber(found)}`;
    return bestSolutionFacts({
      key: `minlplib:${name}`,
      title: `What is the best solution to the planning problem “${name}”${about}?`,
      names: [name],
      question: `A planning problem from the MINLPLib collection has ${size}, and some of its formulas are curved. ${asks}`,
      subfield: 'msc:90',
      isSolved,
      word,
      url: record.url,
      answer: answer && isSolved && found ? `${answer}. No plan does better` : answer,
      facts: [
        ...(!isSolved && bound
          ? [{ name: 'What no plan can beat', value: `The value ${readableNumber(bound)}` }]
          : []),
        {
          name: 'When it counts as solved there',
          value: 'At least three programs claim the same result',
        },
        ...(application ? [{ name: 'Where it comes from', value: application }] : []),
      ],
    });
  },

  shapeOf: (item) => instancesIn(item).map(({ fields }) => fields),
  guards: { minRecords: 1450, maxChangePct: 20, maxGonePct: 5 },
});
