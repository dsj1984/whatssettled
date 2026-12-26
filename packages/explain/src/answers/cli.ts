import type { Dataset } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { createAnthropicModel } from '../model.ts';
import { type Charge, leftInRound, leftOnExtraKey } from '../money.ts';
import { AnswerFinder } from './finder.ts';
import type { PaperSearch } from './papers.ts';
import { type AnswerState, answerState } from './state.ts';

export const ANSWERS_USAGE = `  pnpm explain answers run --limit n [--wait minutes]   looks for published answers to n more open questions
  pnpm explain answers report                      what was found. Costs nothing`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly papers: PaperSearch;
  readonly limit: number | null;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function report(state: AnswerState, data: Dataset, others: readonly Charge[]): string {
  const titles = new Map(data.problems.map((row) => [row.id, row.title]));
  const count = (verdict: string) =>
    state.results.filter((each) => each.verdict === verdict).length;
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  const found = state.results.filter((each) => each.papers.length > 0);
  return [
    `Looked at ${state.results.length} questions, ${state.items.length} in progress.`,
    ...['answered', 'partly', 'not_answered', 'too_broad', 'failed'].map(
      (verdict) => `  ${verdict}: ${count(verdict)}`,
    ),
    `Spent: $${spent.toFixed(3)}. Left of its money: $${leftInRound(state.batches, 'answers').toFixed(3)}`,
    `Left on the extra key: $${leftOnExtraKey([...state.batches, ...others]).toFixed(3)}`,
    ...found.flatMap((each) => [
      '',
      `${each.problem_id} ${each.verdict}: ${titles.get(each.problem_id)}`,
      `  Found: ${each.finding}`,
      `  Second reader: ${each.reason}`,
      ...each.papers.map(
        (paper) =>
          `  ${paper.title} (${paper.year}) ${paper.doi ?? paper.id}\n    "${paper.quote}"`,
      ),
    ]),
  ].join('\n');
}

export async function answersCommand(command: string | undefined, context: Context) {
  const { store, root, papers, limit, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await answerState.read(root);
  if (command === 'run' && limit !== null) {
    const finder = new AnswerFinder({
      data,
      state,
      papers,
      limit,
      otherCharges,
      model: createAnthropicModel(),
      log: console.log,
      save: () => answerState.write(root, state),
    });
    await keepGoing(() => finder.advance());
  } else if (command !== 'report') throw new Error(`Usage:\n${ANSWERS_USAGE}`);
  console.log(report(state, data, otherCharges()));
}
