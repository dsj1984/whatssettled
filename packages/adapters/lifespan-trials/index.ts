import { defineAdapter, htmlToText, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const testSchema = z.object({
  /** The year in which the mice of the test were born. */
  year: z.number().int(),
  dose: z.string(),
  age: z.string(),
  /** "males p = 0.0025". Empty when neither sex differed from the mice without the compound. */
  differences: z.array(z.string()),
});
type Test = z.output<typeof testSchema>;
const fieldsSchema = z.object({ compound: z.string().min(1), tests: z.array(testSchema).min(1) });

const HEAD = ['Compound name', 'Year', 'Dose in food', 'Age at initiation', 'Compound'];

/** The text between two marks. The page is not well formed enough to read it as a tree. */
const between = (text: string, start: string, end: string) =>
  text.split(start)[1]?.split(end)[0] ?? '';
const partsOf = (html: string, tag: string) =>
  html
    .split(`<${tag}>`)
    .slice(1)
    .map((part) => part.split(`</${tag}>`)[0] ?? '');
const textOf = (html: string) => htmlToText(html).replace(/\bmo\b/g, 'months');

/** The page writes a letter for the Greek one, and some names with a capital. */
function nameOf(cell: string): string {
  return textOf(cell.split('<nobr>')[0] ?? '')
    .replace(/(^|-)a-/g, '$1α-')
    .replace(/(^|-)b-/g, '$1β-')
    .replace(/^(α-)?[A-Z](?=[a-z]+(?: |$))/, (start) => start.toLowerCase());
}

function testsIn(item: RawItem): (Test & { compound: string })[] {
  const table = between(item.body, 'id="table_white"', '</table>');
  const head = partsOf(
    between(table, '<thead>', '<tbody>').replace(/<th [^>]*>/g, '<th>'),
    'th',
  ).map(textOf);
  if (!HEAD.every((name, i) => head[i]?.startsWith(name))) {
    throw new Error(`The table has other columns: ${head.join(' | ')}`);
  }
  return partsOf(table, 'tr').map((row) => {
    const [compound = '', cohort = '', dose = '', age = '', effect = ''] = partsOf(row, 'td');
    const year = /^C(20\d\d)$/.exec(textOf(cohort))?.[1];
    if (!year) throw new Error(`The cohort is now called ${textOf(cohort)}`);
    return {
      compound: nameOf(compound),
      year: Number(year),
      dose: textOf(dose),
      age: textOf(age),
      differences: between(effect, '<small>', '</small>')
        .split('<br>')
        .map((line) => textOf(line.replace('<', '&lt;')))
        .filter(Boolean),
    };
  });
}

const dayOf = ({ dose, age }: Test) =>
  /^\d/.test(dose) ? `${dose} in the food, from the age of ${age}` : `From the age of ${age}`;

/** Compounds that three US laboratories fed to mice, to see whether they live longer. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const byCompound = new Map<string, Test[]>();
    for (const { compound, ...test } of testsIn(item)) {
      byCompound.set(compound, [...(byCompound.get(compound) ?? []), test]);
    }
    return [...byCompound].map(([compound, tests]) => ({
      native_id: slugify(compound.replaceAll('α', 'a').replaceAll('β', 'b')),
      url: manifest.homeUrl,
      title: `Does ${compound} change how long mice live?`,
      fields: { compound, tests },
    }));
  },

  emit(record) {
    const { compound, tests } = fieldsSchema.parse(record.fields);
    const found = tests.filter(({ differences }) => differences.length > 0);
    const isFound = found.length > 0;
    const sexes = (['females', 'males'] as const).filter((sex) =>
      found.some(({ differences }) => differences.some((line) => line.startsWith(sex))),
    );
    return listedFacts({
      key: `mouse-lifespan:${record.native_id}`,
      title: record.title ?? compound,
      names: [compound],
      label: 'The question',
      question: null,
      // Aging.
      subfield: '1302',
      tier: 'empirical',
      value: isFound ? 'confirmed' : 'inconclusive',
      word: isFound
        ? `a clear difference in ${sexes.join(' and ')}`
        : 'no clear difference from mice without it',
      url: record.url,
      article: record.url,
      on: null,
      facts: [
        {
          name: 'The answer',
          value: isFound
            ? `Yes, in ${sexes.length === 2 ? 'both sexes' : `${sexes[0]} only`}. This is a result in mice and says nothing about people`
            : 'No clear difference was found. A small effect could have been missed',
        },
        ...tests.map((test) => ({
          name: `Mice born in ${test.year}`,
          value: `${dayOf(test)}. ${test.differences.length > 0 ? `Difference in ${test.differences.join('; ')}` : 'No clear difference'}`,
        })),
      ],
    });
  },

  shapeOf: (item) => testsIn(item).slice(0, 20),
  guards: { minRecords: 45, maxChangePct: 20, maxGonePct: 5 },
});
