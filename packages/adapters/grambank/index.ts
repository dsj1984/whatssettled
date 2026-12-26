import { defineAdapter, listedFacts, parseCsv, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { SUBJECTS } from './questions.ts';

/** The answers of a question that is not about yes or no, in plain words. */
const ORDERS: Readonly<Record<string, readonly [string, string]>> = {
  GB024: ['The number first', 'The noun first'],
  GB025: ['“This” or “that” first', 'The noun first'],
  GB065: ['The owner first', 'What is owned first'],
  GB130: ['The subject first', 'The verb first'],
  GB193: ['The describing word first', 'The noun first'],
  GB203: ['“All” first', 'The noun first'],
};
/** The mark for a question that the grammars of a language do not answer. */
const UNKNOWN = '?';
const NO_FAMILY = 'No known relatives';

const valueRow = z.object({
  Language_ID: z.string().min(1),
  Parameter_ID: z.string().regex(/^GB\d{3}$/),
  Value: z.string().regex(/^[0-3?]$/),
});
const parameterRow = z.object({
  ID: z.string().regex(/^GB\d{3}$/),
  Name: z.string().min(1),
  Description: z.string(),
});
const languageRow = z.object({
  ID: z.string().min(1),
  Name: z.string().min(1),
  Family_name: z.string(),
});
const codeRow = z.object({ Parameter_ID: z.string(), Name: z.string() });

const fieldsSchema = z.object({
  /** What sorts the questions, in SUBJECTS. */
  subject: z.string(),
  question: z.string(),
  /** What Grambank counts as a yes, in its words. */
  about: z.string().nullable(),
  /** The names of the languages with each answer, by family. */
  answers: z.record(z.string(), z.record(z.string(), z.array(z.string()))),
});

/** Checked row by row, because there are 440,000 and the file has more columns. */
const rowsOf = (item: RawItem) => parseCsv(item.body).map((row) => valueRow.parse(row));

const table = <T>(item: RawItem, name: string, schema: z.ZodType<T>): T[] =>
  z.array(schema).parse(parseCsv(item.context[`cldf/${name}.csv`] ?? ''));

const subjectOf = (id: string) => Object.entries(SUBJECTS).find(([, titles]) => titles[id]);

const LONGEST = 450;

/** The first sentences under "Summary", without the marks of Markdown. */
function summaryOf(description: string): string | null {
  const [, section = ''] = /##+ *Summary\s*([\s\S]*?)(?=\n#|$)/.exec(description) ?? [];
  const text = (section.trim().split(/\n\s*\n/)[0] ?? '')
    // A link keeps its words. The address may itself hold brackets.
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/\*+|(?<!\w)_|_(?!\w)|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  let kept = '';
  for (const sentence of text.split(/(?<=[.?!]) (?=[A-Z])/)) {
    if (kept.length + sentence.length > LONGEST) break;
    kept = `${kept} ${sentence}`.trim();
  }
  return kept || null;
}

const bySize = (a: readonly [string, string[]], b: readonly [string, string[]]) =>
  Number(a[0] === NO_FAMILY) - Number(b[0] === NO_FAMILY) ||
  b[1].length - a[1].length ||
  a[0].localeCompare(b[0], 'en');

const count = (languages: number) =>
  `${languages.toLocaleString('en-US')} ${languages === 1 ? 'language' : 'languages'}`;

/** The answers in the order of the page, each with its name. Unknown ones come last. */
function namedAnswers(id: string, isOrder: boolean): (readonly [string, string])[] {
  const [first = 'The first order', second = 'The second order'] = ORDERS[id] ?? [];
  const named = isOrder
    ? ([
        ['1', first],
        ['2', second],
        ['3', 'Both orders'],
        ['0', 'Neither'],
      ] as const)
    : ([
        ['1', 'Yes'],
        ['0', 'No'],
      ] as const);
  return [...named, [UNKNOWN, 'Not known']];
}

/**
 * What linguists read in the grammars of some 2,400 languages: 195 questions, mostly with yes
 * or no as the answer. Each question has a page, and the languages are listed on it.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const languages = new Map(table(item, 'languages', languageRow).map((row) => [row.ID, row]));
    const answers = new Map<string, Record<string, Record<string, string[]>>>();
    for (const { Language_ID, Parameter_ID, Value } of rowsOf(item)) {
      const language = languages.get(Language_ID);
      if (!language) throw new Error(`Grambank lists no language ${Language_ID}`);
      const ofQuestion = answers.get(Parameter_ID) ?? {};
      answers.set(Parameter_ID, ofQuestion);
      ofQuestion[Value] ??= {};
      const families = ofQuestion[Value];
      const family = language.Family_name || NO_FAMILY;
      families[family] ??= [];
      families[family].push(language.Name);
    }
    return table(item, 'parameters', parameterRow).flatMap(({ ID, Name, Description }) => {
      const found = answers.get(ID);
      if (!found) return [];
      for (const names of Object.values(found).flatMap(Object.values)) names.sort();
      return {
        native_id: ID,
        url: `https://grambank.clld.org/parameters/${ID}`,
        title: Name,
        fields: {
          subject: subjectOf(ID)?.[0] ?? 'Other questions',
          question: Name,
          about: summaryOf(Description),
          answers: found,
        },
      };
    });
  },

  emit(record) {
    const { about, answers, question, subject } = fieldsSchema.parse(record.fields);
    const id = record.native_id;
    const lists = namedAnswers(id, '2' in answers).flatMap(([value, name]) => {
      const families = Object.entries(answers[value] ?? {}).sort(bySize);
      if (families.length === 0) return [];
      const size = families.flatMap(([, names]) => names).length;
      return {
        value,
        size,
        name: `${name}: ${count(size)}`,
        entries: families.map(([family, names]) => ({ name: family, text: names.join(', ') })),
      };
    });
    const unknown = lists.find(({ value }) => value === UNKNOWN)?.size ?? 0;
    const asked = lists.reduce((sum, { size }) => sum + size, 0);
    return listedFacts({
      key: `grammar-question:${id}`,
      title: subjectOf(id)?.[1][id] ?? question,
      names: [id, question],
      label: 'The question',
      question: null,
      quote: about ? { text: about, license: 'CC-BY-4.0' } : undefined,
      subfield: 'own:grammar',
      tier: 'empirical',
      value: unknown === 0 ? 'solved_unspecified' : 'partly_settled',
      word: `answered for ${(asked - unknown).toLocaleString('en-US')} of ${count(asked)}`,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'As Grambank asks it', value: question },
        { name: 'Subject', value: subject },
      ],
      topic: {
        title: 'The answer for each language',
        note: 'By language family. “Not known” means that the grammars read so far do not say.',
        lists: lists.map(({ name, entries }) => ({ name, entries })),
      },
    });
  },

  // Every row has the same columns, so one of each table shows a change.
  shapeOf: (item) => [
    rowsOf({ ...item, body: item.body.split('\n', 2).join('\n') }),
    table(item, 'parameters', parameterRow)[0],
    table(item, 'languages', languageRow)[0],
    table(item, 'codes', codeRow)[0],
  ],
  guards: { minRecords: 180, maxChangePct: 20, maxGonePct: 5 },
});
