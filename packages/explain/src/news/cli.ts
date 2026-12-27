import type { Dataset } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { createBatchModel } from '../model.ts';
import { type Charge, leftInRound } from '../money.ts';
import { NEWS_ROUND, NewsFinder, toNewsRequest } from './finder.ts';
import { type NewsState, newsState } from './state.ts';

export const NEWS_USAGE = `  pnpm explain news run --problems P1,P2 --since 2026-12-01 [--wait minutes]   looks for major news on them
  pnpm explain news report                         what was found. Costs nothing`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly problems: string | undefined;
  readonly since: string | undefined;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function report(state: NewsState, data: Dataset): string {
  const titles = new Map(data.problems.map((row) => [row.id, row.title]));
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Looked at ${state.results.length} questions, ${state.items.length} in progress.`,
    `Spent: $${spent.toFixed(3)}. Left of its money: $${leftInRound(state.batches, NEWS_ROUND).toFixed(3)}`,
    ...state.results.flatMap(({ problem_id, verdict, found, reason, usd }) => [
      '',
      `${problem_id} ${verdict} ($${usd.toFixed(3)}): ${titles.get(problem_id)}`,
      ...(found ? [`  ${found.dated}: ${found.text}`, `  ${found.source_url}`] : []),
      ...(reason ? [`  ${reason}`] : []),
    ]),
  ].join('\n');
}

export async function newsCommand(command: string | undefined, context: Context) {
  const { store, root, problems, since, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await newsState.read(root);
  if (command === 'run' && problems && since) {
    const finder = new NewsFinder({
      data,
      state,
      problems: problems.split(',').map((id) => id.trim()),
      since,
      otherCharges,
      model: createBatchModel(toNewsRequest),
      log: console.log,
      save: () => newsState.write(root, state),
    });
    await keepGoing(() => finder.advance());
  } else if (command !== 'report') throw new Error(`Usage:\n${NEWS_USAGE}`);
  console.log(report(state, data));
}
