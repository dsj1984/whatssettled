import {
  bestSolutionFacts,
  countOf,
  defineAdapter,
  firstTable,
  htmlToText,
  type RawItem,
  readableNumber,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const COLUMNS = ['Instance', 'Status', 'Variables', 'Constraints', 'Submitter', 'Group'] as const;
const OBJECTIVE = 'Objective';

/** Whether the best solution is known and proved, and how long a computer needs for the proof. */
const STATUSES = {
  easy: { isSolved: true, meaning: 'an ordinary solver proves it within an hour' },
  hard: { isSolved: true, meaning: 'solved, with a longer run or special methods' },
  open: { isSolved: false, meaning: 'not reported solved so far' },
} as const;

const fieldsSchema = z.object({
  status: z.string(),
  variables: z.int().positive(),
  constraints: z.int().nonnegative(),
  submitter: z.string().nullable(),
  group: z.string().nullable(),
  /** The best value, "Infeasible" or "Unbounded". Null when no solution was found yet. */
  objective: z.string().nullable(),
});

const wordOrNull = (text: string) => (['', '–', 'NA'].includes(text) ? null : text);

function instancesIn(item: RawItem) {
  const [head = [], ...rows] = firstTable(item.body).map((row) => row.map(htmlToText));
  const places = [...COLUMNS, OBJECTIVE].map((name) => {
    const place = head.indexOf(name);
    if (place < 0) throw new Error(`The table has no column "${name}"`);
    return place;
  });
  return rows.map((row) => {
    const [
      name = '',
      status = '',
      variables,
      constraints,
      submitter = '',
      group = '',
      objective = '',
    ] = places.map((place) => row[place]);
    return {
      name,
      fields: {
        status,
        variables: Number(variables),
        constraints: Number(constraints),
        submitter: wordOrNull(submitter),
        group: wordOrNull(group),
        // A star marks a value that nobody has proved to be the best.
        objective: wordOrNull(objective.replaceAll('*', '')),
      },
    };
  });
}

function answerOf(objective: string | null, isSolved: boolean): string | null {
  if (objective === null) return null;
  if (objective === 'Infeasible') return 'No plan meets all the conditions';
  if (objective === 'Unbounded') return 'There is no best plan, because every plan can be bettered';
  return `A plan with the value ${readableNumber(objective)}${isSolved ? '. No plan does better' : ''}`;
}

/** Planning problems from practice and research, with whole numbers among the choices. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    instancesIn(item).map(({ name, fields }) => ({
      native_id: name,
      url: `https://miplib.zib.de/instance_details_${encodeURIComponent(name)}.html`,
      title: name,
      fields,
    })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { status, variables, constraints, submitter, group, objective } = fields;
    const { isSolved, meaning } = readStatus(STATUSES, status);
    const name = record.native_id;
    return bestSolutionFacts({
      key: `miplib:${name}`,
      title: `What is the best solution to the planning problem “${name}”?`,
      names: [name],
      question: `A planning problem from the MIPLIB collection has ${countOf(variables, 'number')} to choose, some or all of them whole, and ${countOf(constraints, 'condition')} to meet. Which choice gives the best value?`,
      subfield: 'msc:90',
      isSolved,
      word: status,
      url: record.url,
      answer: answerOf(objective, isSolved),
      facts: [
        { name: `What “${status}” means there`, value: meaning },
        ...(submitter ? [{ name: 'Submitted by', value: submitter }] : []),
        ...(group ? [{ name: 'Family', value: group }] : []),
      ],
    });
  },

  shapeOf: (item) => instancesIn(item).map(({ fields }) => fields),
  guards: { minRecords: 1000, maxChangePct: 20, maxGonePct: 5 },
});
