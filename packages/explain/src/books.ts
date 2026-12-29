import { z } from 'zod';
import {
  type Charge,
  KEY_CAP_USD,
  KEYS,
  leftInRound,
  leftOnKey,
  POOL,
  READING_CAP_USD,
  RECENT_CAP_USD,
  ROUNDS,
  spentInMonth,
  WRITING_CAP_USD,
} from './money.ts';
import { batchSchema, StateFile } from './state.ts';

/** Every kind of work keeps its own books, in the state folder of the data repository. */
const WRITING = [
  'explanations',
  'questions',
  'checkable',
  'answers',
  'outcomes',
  'news',
  'years',
  'parts',
] as const;
const READING = ['discover', 'scout'] as const;

const book = z.object({ batches: z.array(batchSchema) });

async function readCharges(root: string, names: readonly string[]): Promise<readonly Charge[]> {
  const books = names.map((name) =>
    new StateFile(`${name}.json`, book, () => ({ batches: [] })).read(root),
  );
  return (await Promise.all(books)).flatMap(({ batches }) => batches);
}

/** What the jobs that write have spent, for those that read. */
export function readWritingCharges(root: string): Promise<readonly Charge[]> {
  return readCharges(root, WRITING);
}

/**
 * What the other jobs that write have spent. A job adds up its own book itself, because that one
 * changes while it runs.
 */
export async function readOtherCharges(
  root: string,
  own: (typeof WRITING)[number],
): Promise<() => readonly Charge[]> {
  const charges = await readCharges(
    root,
    WRITING.filter((name) => name !== own),
  );
  return () => charges;
}

/** What every job and both keys have spent, and what is left. */
export async function describeMoney(root: string, now = new Date()): Promise<string> {
  const writing = await readCharges(root, WRITING);
  const reading = await readCharges(root, READING);
  const spent = (usd: number, cap: number) => `$${usd.toFixed(2)} of $${cap}`;
  return [
    'Keys, this month:',
    ...POOL.map((key) => {
      const left = leftOnKey(key, [...writing, ...reading], now, 'reading');
      return `  ${KEYS[key]}: ${spent(KEY_CAP_USD - left, KEY_CAP_USD)}`;
    }),
    'Jobs:',
    `  New and newly settled problems, this week: ${spent(RECENT_CAP_USD - leftInRound(writing, 'recent', now), RECENT_CAP_USD)}`,
    `  Daily writing, this month: ${spent(spentInMonth(writing, now), WRITING_CAP_USD)}`,
    `  Reading new papers, this month: ${spent(spentInMonth(reading, now), READING_CAP_USD)}`,
    'Left of sums approved once:',
    ...ROUNDS.filter((round) => round !== 'recent').map(
      (round) => `  ${round}: $${leftInRound(writing, round, now).toFixed(2)}`,
    ),
  ].join('\n');
}
