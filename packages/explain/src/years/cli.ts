import type { Dataset } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { createBatchModel } from '../model.ts';
import type { Charge } from '../money.ts';
import type { PackReader } from '../pack.ts';
import { toYearRequest, YearFinder } from './finder.ts';
import { readPage } from './pages.ts';
import { guessesFrom } from './record.ts';
import { type YearState, yearState } from './state.ts';

export const YEARS_USAGE = `  pnpm explain years run --problems P1,P2 [--blind P2] [--wait minutes]   finds when they were settled
  pnpm explain years record                        brings the table of guesses up to date. Costs nothing
  pnpm explain years report                        what was found. Costs nothing
      --blind: we know the year of these, and the model is not told, to grade its answers`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly reader: PackReader;
  readonly problems: string | undefined;
  readonly blind: string | undefined;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function report(state: YearState, data: Dataset): string {
  const titles = new Map(data.problems.map((row) => [row.id, row.title]));
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Looked at ${state.results.length} questions, ${state.items.length} in progress.`,
    `Spent: $${spent.toFixed(3)}`,
    ...state.results.flatMap(({ problem_id, blind, guesses, failed, usd }) => [
      '',
      `${problem_id}${blind ? ' (blind)' : ''} $${usd.toFixed(3)}: ${titles.get(problem_id)}`,
      ...guesses.flatMap(({ best, earliest, latest, evidence, quotes, note }) => [
        `  ${best} (${earliest} to ${latest}), ${evidence}. ${note}`,
        ...quotes.map((each) => `    ${each.confirmed ? '+' : '-'} ${each.url} "${each.quote}"`),
      ]),
      ...(failed ? [`  Failed: ${failed}`] : []),
    ]),
  ].join('\n');
}

const idsIn = (list = '') =>
  list
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

export async function yearsCommand(command: string | undefined, context: Context) {
  const { store, root, reader, problems, blind, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await yearState.read(root);
  const record = async () => {
    const known = {
      rows: data.guesses,
      problems: new Set(data.problems.map(({ id }) => id)),
      now: new Date(),
    };
    await store.write('guesses', guessesFrom(state, known));
  };
  if (command === 'run' && problems) {
    const finder = new YearFinder({
      data,
      state,
      reader,
      readPage,
      problems: idsIn(problems),
      blind: new Set(idsIn(blind)),
      otherCharges,
      model: createBatchModel(toYearRequest),
      log: console.log,
      save: () => yearState.write(root, state),
    });
    await keepGoing(() => finder.advance());
    await record();
  } else if (command === 'record') await record();
  else if (command !== 'report') throw new Error(`Usage:\n${YEARS_USAGE}`);
  console.log(report(state, data));
}
