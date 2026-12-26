import {
  defineAdapter,
  type ListedQuestion,
  listedFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { EXPLAINED, FOLLOWS, GOALS, GOALS_EXPLAINED, PLACES, RULES } from './words.ts';

const ruleSchema = z.strictObject({
  /** A letter for the kind of place and how many machines it has, such as "P2". */
  machines: z.string().regex(/^(?:1|[PQRFOJ][23m]?)$/),
  rules: z.array(z.string()),
  goal: z.string(),
  /** Whether a fast method is known, there can hardly be one, or the tables leave it open. */
  answer: z.enum(['fast', 'hard', 'open']),
  shown_by: z.string().nullable(),
  /** A hard problem that is easy as long as all durations are small whole numbers. */
  small_numbers: z.boolean(),
  /** The table, which is also the name of its page. */
  page: z.string(),
  /** When the table was last changed. */
  on: z.iso.date(),
});
type Rule = z.output<typeof ruleSchema>;

const rulesIn = (item: RawItem) => z.array(ruleSchema).parse(JSON.parse(item.body));

function wordFor<T>(words: Readonly<Record<string, T>>, sign: string): T {
  const word = words[sign];
  if (!word) throw new Error(`No words are known for "${sign}"`);
  return word;
}

const formulaOf = ({ machines, rules, goal }: Rule) =>
  [machines, rules.join('; '), goal].join(' | ');

function titleOf({ machines, rules, goal }: Rule): string {
  const [kind = '', count] = machines;
  const place = PLACES[kind];
  if (!place) throw new Error(`No words are known for "${machines}"`);
  const conditions = new Intl.ListFormat('en-GB').format(
    rules.map((rule) => wordFor(RULES, rule).short),
  );
  return `Is there a fast way to ${wordFor(GOALS, goal)} ${place(count)}${conditions && ` with ${conditions}`}?`;
}

const VALUES = {
  fast: 'solved_unspecified',
  hard: 'solved_unspecified',
  open: 'stated_open',
} as const satisfies Record<Rule['answer'], ListedQuestion['value']>;
const WORDS = {
  fast: 'maximal polynomially solvable',
  hard: 'minimal NP-hard',
  open: 'open',
} as const;
const ANSWERS = {
  fast: 'Yes. The time it needs grows only moderately with the size of the problem',
  hard: 'No, unless P equals NP, which hardly anybody expects',
  open: null,
} as const;

function creditOf(shownBy: string | null): NonNullable<ListedQuestion['facts']> {
  if (!shownBy) return [];
  const follows = FOLLOWS[shownBy];
  return [
    follows
      ? { name: 'Follows from', value: follows }
      : { name: 'Shown by', value: shownBy.replace('(-)', '(unpublished)') },
  ];
}

/**
 * Which planning problems a computer can always solve quickly. The tables hold the border: the
 * most general problems with a fast method, the simplest without one, and those in between.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rulesIn(item).map((rule) => ({
      native_id: slugify(formulaOf(rule)),
      url: manifest.homeUrl,
      title: titleOf(rule),
      fields: rule,
    })),

  emit(record) {
    const rule = ruleSchema.parse(record.fields);
    const { answer, machines, small_numbers, page, on } = rule;
    const explained = EXPLAINED[machines[0] ?? ''];
    const known = ANSWERS[answer];
    return listedFacts({
      key: `schedule-rule:${record.native_id}`,
      title: record.title ?? '',
      names: [formulaOf(rule)],
      label: 'The question',
      question: `${explained ? `${explained} ` : ''}Trying all plans takes far too long. Is there a method that always finds the best one, in a time that grows only moderately with the size of the problem?`,
      subfield: 'msc:90',
      tier: 'formal',
      value: VALUES[answer],
      word: WORDS[answer],
      url: record.url,
      article: record.url,
      on: answer === 'open' ? on : null,
      facts: [
        ...(known ? [{ name: 'The answer', value: known }] : []),
        ...(small_numbers
          ? [
              {
                name: 'An exception',
                value: 'It is fast while all durations are small whole numbers',
              },
            ]
          : []),
        ...creditOf(rule.shown_by),
        { name: 'What counts', value: wordFor(GOALS_EXPLAINED, rule.goal) },
        ...rule.rules.map((sign) => ({ name: 'Rule', value: wordFor(RULES, sign).long })),
        { name: 'In short form', value: formulaOf(rule) },
        {
          name: 'The table',
          value: `Last changed ${on}`,
          url: `http://www2.informatik.uni-osnabrueck.de/knust/class/dateien/classes/${page}/${page}.html`,
        },
      ],
    });
  },

  shapeOf: rulesIn,
  guards: { minRecords: 370, maxChangePct: 20, maxGonePct: 5 },
});
