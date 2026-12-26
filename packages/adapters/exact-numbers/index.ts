import {
  bestSolutionFacts,
  defineAdapter,
  htmlToText,
  type ParsedRecord,
  type RawItem,
  wikiRows,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { type Kind, manifest, PAGES } from './manifest.ts';

const fieldsSchema = z.object({
  kind: z.enum(['ramsey', 'sorting', 'ruler', 'kissing']),
  size: z.int().positive(),
  /** The second size, which only the guests at a party have. */
  other: z.int().positive().nullable(),
  /** The number lies between these two. It is known when they are the same. */
  low: z.int().positive(),
  high: z.int().positive(),
  /** When the exact number was proved and by whom, where the table says so. */
  year: z.string().nullable(),
  proved_by: z.string().nullable(),
});
type Fields = z.output<typeof fieldsSchema>;

interface Question {
  readonly subfield: string;
  readonly name: string;
  title(fields: Fields): string;
  question(fields: Fields): string;
}

const QUESTIONS: Readonly<Record<Kind, Question>> = {
  ramsey: {
    subfield: 'msc:05',
    name: 'Ramsey number',
    title: ({ size, other }) =>
      `How many guests make sure that ${size} all know each other or ${other} are all strangers?`,
    question: ({ size, other }) =>
      `At a party, any two guests either know each other or do not. What is the smallest number of guests that always includes ${size} who all know each other, or ${other} who are all strangers?`,
  },
  sorting: {
    subfield: 'msc:68',
    name: 'optimal sorting network',
    title: ({ size }) => `How few comparisons can a fixed network use to sort ${size} numbers?`,
    question: ({ size }) =>
      `A sorting network compares pairs of numbers in an order fixed in advance, and swaps a pair that is in the wrong order. What is the smallest number of comparisons that sorts any ${size} numbers?`,
  },
  ruler: {
    subfield: 'msc:05',
    name: 'optimal Golomb ruler',
    title: ({ size }) => `How short can a ruler with ${size} marks be if no distance repeats?`,
    question: ({ size }) =>
      `A Golomb ruler has marks at whole numbers, and no two pairs of marks are the same distance apart. How short can one with ${size} marks be?`,
  },
  kissing: {
    subfield: 'msc:52',
    name: 'kissing number',
    title: ({ size }) =>
      `How many balls can touch one ball of the same size in ${size} dimensions?`,
    question: ({ size }) =>
      `Balls of equal size are placed around one more, without overlapping. How many can touch it at the same time in ${size} dimensions?`,
  },
};

const numbers = (n: number) => n.toLocaleString('en-US');

/** "36–40" is a range and "1,154" a number. Anything else is no entry of a table. */
function boundsOf(text: string): { low: number; high: number } | null {
  const [, low, high = low] = /^([\d,]+)(?:–([\d,]+))?$/.exec(text) ?? [];
  if (!low || !high) return null;
  const [from, to] = [low, high].map((part) => Number(part.replaceAll(',', ''))) as [
    number,
    number,
  ];
  if (from > to) throw new Error(`"${text}" ends below its start`);
  return { low: from, high: to };
}

type Entry = Pick<Fields, 'size' | 'low' | 'high'> & Partial<Fields>;

/** The first row holds one size, the first column the other. The lower half of the table is empty. */
function ramseyNumbers([header = [], ...rows]: string[][]): Entry[] {
  return rows.flatMap(([first, ...cells]) =>
    cells.flatMap((cell, i) => {
      const [size, other] = [Number(first), Number(header[i + 1])];
      const bounds = boundsOf(cell);
      // With 1 or 2 the answer needs no thought.
      return bounds && size >= 3 && other >= size ? [{ size, other, ...bounds }] : [];
    }),
  );
}

/** Two tables stand on their side: a row of sizes, and further down the bounds for each. */
function sortingNetworks(rows: string[][]): Entry[] {
  const starts = rows.flatMap(([first], i) => (first === 'n' ? [i] : []));
  return starts.flatMap((start, i) => {
    const table = rows.slice(start, starts[i + 1]);
    const row = (name: string) => table.find(([first]) => first?.startsWith(name)) ?? [];
    const [sizes = [], most, least] = [table[0], row('Size, upper'), row('Size, lower')];
    return sizes.slice(1).flatMap((size, column) => {
      const high = boundsOf(most[column + 1] ?? '')?.high;
      // The first table leaves the lower bound out where it is the same.
      const low = boundsOf(least[column + 1] ?? '')?.low ?? high;
      return high && low && Number(size) >= 3 ? [{ size: Number(size), low, high }] : [];
    });
  });
}

function golombRulers(rows: string[][]): Entry[] {
  return rows.flatMap(([order = '', length = '', , proved = '', by = '']) => {
    const bounds = boundsOf(length);
    if (!/^\d+$/.test(order) || !bounds || Number(order) < 4) return [];
    const year = /\b\d{4}\b/.exec(proved)?.[0] ?? null;
    return [{ size: Number(order), ...bounds, year, proved_by: by || null }];
  });
}

/** An exact number fills both columns, so its row has no third cell. */
function kissingNumbers(rows: string[][]): Entry[] {
  return rows.flatMap(([dimension = '', least = '', most]) => {
    const bounds = boundsOf(most ? `${least}–${most}` : least);
    return bounds && Number(dimension) >= 2 ? [{ size: Number(dimension), ...bounds }] : [];
  });
}

const READERS: Readonly<Record<Kind, (rows: string[][]) => Entry[]>> = {
  ramsey: ramseyNumbers,
  sorting: sortingNetworks,
  ruler: golombRulers,
  kissing: kissingNumbers,
};

function entriesIn(item: RawItem): ParsedRecord[] {
  const [name] = Object.entries(PAGES).find(([, url]) => url === item.url) ?? [];
  if (!name) throw new Error(`Nothing is known about ${item.url}`);
  const kind = name as Kind;
  const rows = wikiRows(item.body).map((row) => row.map(htmlToText));
  return READERS[kind](rows).map((entry) => {
    const fields: Fields = { kind, other: null, year: null, proved_by: null, ...entry };
    return {
      native_id: `${kind}-${fields.size}${fields.other ? `-${fields.other}` : ''}`,
      title: QUESTIONS[kind].title(fields),
      url: item.url,
      fields: { ...fields },
    };
  });
}

/** Numbers with a simple meaning that take a proof to pin down. Beyond small sizes, few are known. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: entriesIn,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { kind, low, high, year, proved_by } = fields;
    const { name, question, subfield } = QUESTIONS[kind];
    const isSolved = low === high;
    return bestSolutionFacts({
      key: `exact-number:${record.native_id}`,
      title: record.title ?? record.native_id,
      names: [name],
      question: question(fields),
      subfield,
      isSolved,
      word: isSolved ? numbers(low) : `${numbers(low)}–${numbers(high)}`,
      url: record.url,
      on: isSolved ? year : null,
      answer: isSolved
        ? numbers(low)
        : `The number is at least ${numbers(low)} and at most ${numbers(high)}`,
      facts: [
        { name: 'Known as', value: name },
        ...(proved_by ? [{ name: 'Proved by', value: proved_by }] : []),
        ...(isSolved && year ? [{ name: 'Proved in', value: year }] : []),
      ],
    });
  },

  shapeOf: (item) => entriesIn(item).map(({ fields }) => fields),
  guards: { minRecords: 100, maxChangePct: 20, maxGonePct: 5 },
});
