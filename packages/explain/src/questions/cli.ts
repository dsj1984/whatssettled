import { type Dataset, parseId } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { describeMoney } from '../books.ts';
import { tellOwner } from '../limits.ts';
import { createAnthropicModel } from '../model.ts';
import type { Charge } from '../money.ts';
import { QUESTION_PROMPT, writeRequest } from './prompts.ts';
import { type QuestionState, questionState } from './state.ts';
import { parseWriters, spread, Trial } from './trial.ts';
import { type QuestionReader, QuestionWriter } from './writer.ts';

export const QUESTIONS_USAGE = `  pnpm explain questions run [--limit n] [--wait minutes]   at most n problems in this run
  pnpm explain questions plan                      how many are to be written, and the next ones
  pnpm explain questions pack <problem>            prints the first request. Costs nothing
  pnpm explain questions status                    what was spent, and what was given up on
  pnpm explain questions rewrite <problem>         asks for a better question in the next run
  pnpm explain questions recheck                   puts questions of an older prompt through today's check
  pnpm explain questions withdraw <problem>        takes a question off the site
  pnpm explain questions trial --writers opus:low,haiku:medium --limit n
                                                   compares models on n problems. Publishes nothing`;

const SHOWN = 20;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly reader: QuestionReader;
  readonly limit: number | null;
  readonly writers: string | undefined;
  /** What explanations spent under the same cap. */
  readonly otherCharges: () => readonly Charge[];
  /** Calls `advance` until nothing is running or the time is up. */
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

/** Parts of one file belong to several problems, and each problem is asked about twice or more. */
export function readOnce(reader: QuestionReader): QuestionReader {
  const texts = new Map<string, Promise<string | null>>();
  const papers = new Map<string, ReturnType<QuestionReader['read']>>();
  const once = (key: string, read: () => Promise<string | null>) => {
    const text = texts.get(key) ?? read();
    texts.set(key, text);
    return text;
  };
  return {
    read: (url) => {
      const paper = papers.get(url) ?? reader.read(url);
      papers.set(url, paper);
      return paper;
    },
    readSourceFile: (url, commit) =>
      once(`${url} ${commit}`, () => reader.readSourceFile(url, commit)),
    readArticle: (url) => once(url, () => reader.readArticle(url)),
    // It keeps what it has read, a hundred questions at a time.
    readAsked: (id) => reader.readAsked(id),
    linksIn: (id) => reader.linksIn(id),
    readPosed: (url) => once(url, () => reader.readPosed(url)),
  };
}

function describeStatus(data: Dataset, state: QuestionState): string {
  const mine = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  return [
    `Questions written: ${data.questions.length}, for $${mine.toFixed(3)} since the start`,
    `In progress: ${state.items.length}`,
    `Given up on: ${state.dropped.length}`,
    ...state.dropped
      .slice(-SHOWN)
      .map(({ problem_id, reasons }) => `  ${problem_id}: ${reasons.join(' | ')}`),
  ].join('\n');
}

export async function questionsCommand(
  command: string | undefined,
  subject: string | undefined,
  context: Context,
): Promise<void> {
  const { store, root, limit, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await questionState.read(root);
  const save = async () => {
    await store.write('questions', data.questions);
    await questionState.write(root, state);
  };

  if (command === 'status') {
    console.log(describeStatus(data, state));
    return;
  }
  if ((command === 'rewrite' || command === 'withdraw') && subject) {
    const row = data.questions.find((each) => each.problem_id === subject);
    if (row?.state !== 'ai_checked') throw new Error(`${subject} has no current question`);
    row.state = command === 'rewrite' ? 'out_of_date' : 'withdrawn';
    await store.write('questions', data.questions);
    return;
  }

  const reader = readOnce(context.reader);
  const free = new QuestionWriter({
    data,
    state,
    reader,
    save,
    model: {
      submit: () => Promise.reject(new Error('This command does not spend money')),
      collect: async () => null,
    },
  });
  if (command === 'plan') {
    const waiting = free.candidates();
    console.log(`${waiting.length} problems need a question. The next ones:`);
    for (const each of waiting.slice(0, limit ?? SHOWN)) console.log(`  ${each.problem_id}`);
    return;
  }
  if (command === 'recheck') {
    console.log(`${free.recheck()} questions are checked again in the next run.`);
    await save();
    return;
  }
  if (command === 'pack' && subject) {
    const description = await free.describe(subject);
    if (description === null) throw new Error(`${subject} has no article to read`);
    console.log(`${QUESTION_PROMPT}\n-----\n${writeRequest(description, null, [])}`);
    return;
  }
  if (command === 'trial' && context.writers && limit) {
    const inOrder = free
      .candidates()
      .toSorted(
        (a, b) => (parseId('problem', a.problem_id) ?? 0) - (parseId('problem', b.problem_id) ?? 0),
      );
    const before = [...state.batches];
    const trial = new Trial({
      data,
      reader,
      model: createAnthropicModel(),
      problems: spread(inOrder, limit),
      writers: parseWriters(context.writers),
      otherCharges: () => [...before, ...otherCharges()],
      save: async (batches) => {
        state.batches = [...before, ...batches];
        await questionState.write(root, state);
      },
      log: console.log,
    });
    await keepGoing(() => trial.advance());
    console.log(trial.report());
    return;
  }
  if (command !== 'run') throw new Error(`Usage:\n${QUESTIONS_USAGE}`);

  const writer = new QuestionWriter({
    data,
    state,
    reader,
    save,
    otherCharges,
    model: createAnthropicModel(),
    log: console.log,
    ...(limit === null ? {} : { only: free.candidates().slice(0, limit) }),
  });
  await keepGoing(() => writer.advance());
  console.log(describeStatus(data, state));
  console.log(await describeMoney(root));
  await tellOwner(writer.notices);
}
