import {
  bestSolutionFacts,
  defineAdapter,
  parseCsv,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const whole = z
  .string()
  .regex(/^-?\d+$/)
  .transform(Number);

/** "2" where the number is known, and "[2,3]" where it is one of these. */
const rangeSchema = z.string().regex(/^(?:\d+|\[\d+(?:,\d+)+\])$/);

const rowSchema = z.object({
  name: z.string().regex(/^\d+[an]?_\d+$/),
  crossings: whole,
  alternating: z.enum(['Y', 'N']),
  signature: whole,
  genus: whole,
  unknotting: rangeSchema,
  slice_genus: rangeSchema,
});

const fieldsSchema = z.object({
  crossings: z.int().min(3),
  is_alternating: z.boolean(),
  signature: z.int(),
  genus: z.int().positive(),
  unknotting: rangeSchema,
  slice_genus: rangeSchema,
});

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

/** "12n_887" is written 12n₈₈₇ in books. */
const symbolOf = (name: string) =>
  name.replace(/_(\d+)$/, (_, digits: string) =>
    digits.replace(/\d/g, (digit) => String.fromCodePoint(0x2080 + Number(digit))),
  );

/** "[2,3]" is "2 or 3". */
const inWords = (range: string) => range.replace(/[[\]]/g, '').split(',').join(' or ');

/** The page of a knot, by its name. */
const KNOT =
  'https://knotinfo.org/results.php?searchmode=singleknot&submittype=singleknot&singleknot=';

/** Closed loops of string. To undo one, the string has to pass through itself some number of times. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: (item) =>
    rowsIn(item).map(({ name, alternating, ...row }) => ({
      native_id: name,
      url: `${KNOT}${name}`,
      title: symbolOf(name),
      fields: { ...row, is_alternating: alternating === 'Y' },
    })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { unknotting, slice_genus, crossings } = fields;
    const isSolved = !unknotting.startsWith('[');
    const symbol = record.title ?? record.native_id;
    return bestSolutionFacts({
      key: `knot:${record.native_id}`,
      title: `How many times must the knot ${symbol} pass through itself to come undone?`,
      names: [`unknotting number of ${symbol}`, record.native_id],
      question: `The knot ${symbol} is a closed loop of string that crosses itself ${crossings} times when drawn flat. If the string may pass through itself, how few passes turn it into a plain loop?`,
      subfield: 'msc:57',
      isSolved,
      word: unknotting,
      url: record.url,
      answer: isSolved ? unknotting : `The number is ${inWords(unknotting)}`,
      facts: [
        { name: 'Known as', value: 'The unknotting number' },
        { name: 'Crossings', value: String(crossings) },
        { name: 'Alternating', value: fields.is_alternating ? 'Yes' : 'No' },
        { name: 'Genus', value: String(fields.genus) },
        { name: 'Genus in four dimensions', value: inWords(slice_genus) },
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 2900, maxChangePct: 10, maxGonePct: 1 },
});
