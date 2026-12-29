import type { Dataset } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { describeMoney } from '../books.ts';
import type { ExtraReading } from '../extra-reading.ts';
import { tellOwner } from '../limits.ts';
import { createAnthropicModel } from '../model.ts';
import type { Charge } from '../money.ts';
import type { PackReader } from '../pack.ts';
import { type ExactState, exactState } from './state.ts';
import { ExactWriter } from './writer.ts';

export const EXACT_USAGE = `  pnpm explain exact run [--limit n] [--wait minutes]   adds the exact statement to at most n more explanations
  pnpm explain exact plan                          which explanations lack one. Costs nothing
  pnpm explain exact status                        what was added, given up on and spent`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly data: Dataset;
  readonly extra: ExtraReading;
  readonly reader: PackReader;
  readonly limit: number | null;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function describeStatus({ batches, items, dropped, added }: ExactState): string {
  const spent = batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Statements added: ${added.length}. In progress: ${items.length}`,
    `Spent: $${spent.toFixed(3)}`,
    `Given up on: ${dropped.length}`,
    ...dropped.map((each) => `  ${each.explanation_id}: ${each.reasons.join(' | ')}`),
  ].join('\n');
}

export async function exactCommand(command: string | undefined, context: Context): Promise<void> {
  const { store, root, data, extra, reader, limit, otherCharges, keepGoing } = context;
  const state = await exactState.read(root);
  if (command === 'status') {
    console.log(describeStatus(state));
    return;
  }
  if (command !== 'run' && command !== 'plan') throw new Error(`Usage:\n${EXACT_USAGE}`);
  const writer = new ExactWriter({
    data,
    state,
    extra,
    reader,
    otherCharges,
    model: createAnthropicModel(),
    log: console.log,
    ...(limit === null ? {} : { limit }),
    // Explanations first: writing one twice is better than losing one that was paid for.
    save: async () => {
      await store.write('explanations', data.explanations);
      await exactState.write(root, state);
    },
  });
  if (command === 'plan') {
    const rows = writer.candidates();
    const titles = new Map(data.problems.map((row) => [row.id, row.title]));
    console.log(`${rows.length} explanations lack the exact statement:`);
    for (const row of rows.slice(0, limit ?? rows.length)) {
      console.log(`${row.id}\t${titles.get(row.problem_id)}`);
    }
    return;
  }
  await keepGoing(() => writer.advance());
  console.log(describeStatus(state));
  console.log(await describeMoney(root));
  await tellOwner(writer.notices);
}
