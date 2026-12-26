import type { RecordStore } from '@whatssettled/core/record-store';
import { createAnthropicModel } from '../model.ts';
import { type Charge, leftInRound, leftOnExtraKey } from '../money.ts';
import type { QuestionReader } from '../questions/writer.ts';
import { CheckableSorter } from './sorter.ts';
import { type CheckableState, checkableState } from './state.ts';

export const CHECKABLE_USAGE = `  pnpm explain checkable run [--limit n] [--wait minutes]   sorts at most n more open problems
  pnpm explain checkable plan                      how many are to be sorted. Costs nothing
  pnpm explain checkable status                    what was found and what was spent`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly reader: QuestionReader;
  readonly limit: number | null;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function describeStatus(found: number, state: CheckableState, others: readonly Charge[]): string {
  const by = new Map<string, number>();
  for (const entry of state.no) by.set(entry.by, (by.get(entry.by) ?? 0) + 1);
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Problems that a computer could settle: ${found}`,
    `Turned away: ${state.no.length}`,
    ...[...by].sort((a, b) => b[1] - a[1]).map(([reason, count]) => `  ${reason}: ${count}`),
    `Turned away by the first reader, and tested again: ${state.no.filter((entry) => entry.audit).length} stayed out`,
    `In progress: ${state.items.length}`,
    `Spent: $${spent.toFixed(3)}. Left of its money: $${leftInRound(state.batches, 'checkable').toFixed(3)}`,
    `Left on the extra key: $${leftOnExtraKey([...state.batches, ...others]).toFixed(3)}`,
  ].join('\n');
}

export async function checkableCommand(command: string | undefined, context: Context) {
  const { store, root, reader, limit, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await checkableState.read(root);
  const status = () => describeStatus(data.computer_checks.length, state, otherCharges());
  if (command === 'status') {
    console.log(status());
    return;
  }
  if (command !== 'run' && command !== 'plan') throw new Error(`Usage:\n${CHECKABLE_USAGE}`);
  const sorter = new CheckableSorter({
    data,
    state,
    reader,
    otherCharges,
    model: createAnthropicModel(),
    log: console.log,
    ...(limit === null ? {} : { limit }),
    save: async () => {
      await store.write('computer_checks', data.computer_checks);
      await checkableState.write(root, state);
    },
  });
  if (command === 'plan') {
    console.log(`${sorter.candidates().length} open problems are to be sorted.`);
    return;
  }
  await keepGoing(() => sorter.advance());
  console.log(status());
}
