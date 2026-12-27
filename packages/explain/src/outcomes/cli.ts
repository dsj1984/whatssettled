import type { RecordStore } from '@whatssettled/core/record-store';
import { ExtraReading, type ExtraReadingFile } from '../extra-reading.ts';
import { createAnthropicModel } from '../model.ts';
import { type Charge, leftForRecent, leftOnExtraKey } from '../money.ts';
import { recentProblems } from '../recent.ts';
import type { ReferenceReader } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import { type OutcomeState, outcomeState } from './state.ts';
import { OutcomeWriter } from './writer.ts';

export const OUTCOMES_USAGE = `  pnpm explain outcomes run [--limit n] [--wait minutes]   says what the answer is on at most n more settled pages
  pnpm explain outcomes plan                       how many have none. Costs nothing
  pnpm explain outcomes status                     what was written, given up on and spent
  pnpm explain outcomes withdraw <problem>         takes an answer off its page for good`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly reading: ExtraReadingFile;
  readonly reader: ReferenceReader;
  readonly limit: number | null;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function describeStatus(written: number, state: OutcomeState, others: readonly Charge[]): string {
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Answers on pages: ${written}. In progress: ${state.items.length}`,
    `Spent: $${spent.toFixed(3)}. Left for recent problems: $${leftForRecent([...state.batches, ...others], new Date()).toFixed(3)} this month`,
    `Left on the extra key: $${leftOnExtraKey([...state.batches, ...others]).toFixed(3)}`,
    `Given up on: ${state.dropped.length}`,
    ...state.dropped.map((each) => `  ${each.problem_id}: ${each.reasons.join(' | ')}`),
  ].join('\n');
}

export async function outcomesCommand(
  command: string | undefined,
  subject: string | undefined,
  context: Context,
): Promise<void> {
  const { store, root, reading, reader, limit, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await outcomeState.read(root);
  const status = () => {
    const written = data.outcomes.filter((row) => row.state === 'ai_checked').length;
    return describeStatus(written, state, otherCharges());
  };
  if (command === 'status') {
    console.log(status());
    return;
  }
  if (command === 'withdraw' && subject) {
    const row = data.outcomes.find((each) => each.problem_id === subject);
    if (!row) throw new Error(`${subject} has no answer`);
    row.state = 'withdrawn';
    await store.write('outcomes', data.outcomes);
    return;
  }
  if (command !== 'run' && command !== 'plan') throw new Error(`Usage:\n${OUTCOMES_USAGE}`);
  const writer = new OutcomeWriter({
    data,
    state,
    extra: new ExtraReading(reading, data, recentProblems(data, new CurrentVersions(data))),
    reader,
    otherCharges,
    model: createAnthropicModel(),
    log: console.log,
    ...(limit === null ? {} : { limit }),
    // Answers first: writing one twice is better than losing one that was paid for.
    save: async () => {
      await store.write('outcomes', data.outcomes);
      await outcomeState.write(root, state);
    },
  });
  if (command === 'plan') {
    const candidates = writer.candidates();
    console.log(`${candidates.length} settled pages have an explanation and no answer. The next:`);
    for (const id of candidates.slice(0, limit ?? 20)) {
      console.log(`${id}\t${data.problems.find((row) => row.id === id)?.title}`);
    }
    return;
  }
  await keepGoing(() => writer.advance());
  console.log(status());
}
