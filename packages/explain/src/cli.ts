import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createHttpClient } from '@whatssettled/adapter-kit';
import { RecordStore } from '@whatssettled/core/record-store';
import { Explainer } from './advance.ts';
import { ANSWERS_USAGE, answersCommand } from './answers/cli.ts';
import { createPaperSearch } from './answers/papers.ts';
import { answerState } from './answers/state.ts';
import { createArticleReader } from './article.ts';
import { describeMoney } from './books.ts';
import { CHECKABLE_USAGE, checkableCommand } from './checkable/cli.ts';
import { checkableState } from './checkable/state.ts';
import { markReviewed, rewrite, withdraw } from './decide.ts';
import { ExtraReading, readExtraReading } from './extra-reading.ts';
import { tellOwner } from './limits.ts';
import { createAnthropicModel } from './model.ts';
import { RECENT_CAP_USD, WRITING_CAP_USD, worstCost } from './money.ts';
import { NEWS_USAGE, newsCommand } from './news/cli.ts';
import { newsState } from './news/state.ts';
import { OUTCOMES_USAGE, outcomesCommand } from './outcomes/cli.ts';
import { outcomeState } from './outcomes/state.ts';
import { buildPack } from './pack.ts';
import { draftRequest, PROMPTS } from './prompts.ts';
import { createAskedReader, mathOverflowIds } from './questions/asked.ts';
import { QUESTIONS_USAGE, questionsCommand, readOnce } from './questions/cli.ts';
import { questionState } from './questions/state.ts';
import { pickRecent, recentProblems } from './recent.ts';
import { createReferenceReader } from './references.ts';
import { MAX_EXPLAINED, selectProblems } from './select.ts';
import { type ExplainState, explainState } from './state.ts';
import { CurrentVersions } from './versions.ts';
import { findWellKnown, readWellKnown } from './well-known.ts';

const USAGE = `Usage:
  pnpm explain run [--data dir] [--limit n] [--wait minutes] [--recent]
  pnpm explain plan [--data dir] [--limit n] [--recent]   what would be written next. Costs nothing
  pnpm explain pack <problem> [--data dir]         prints the first request. Costs nothing
  pnpm explain status [--data dir]                 what was spent, and what was given up on
  pnpm explain money [--data dir]                  what every job and both keys have spent
  pnpm explain review <explanation> --by <actor>   a named person has read it
  pnpm explain rewrite <explanation>               asks for a better version in the next run
  pnpm explain withdraw <explanation>              takes it off its page
${QUESTIONS_USAGE}
${CHECKABLE_USAGE}
${ANSWERS_USAGE}
${OUTCOMES_USAGE}
${NEWS_USAGE}

--data defaults to ./data. "run" needs one of the two API keys and spends money, up to
$${WRITING_CAP_USD} a month. --limit is how many problems may have an explanation, at most ${MAX_EXPLAINED}.
--recent also starts on notable new problems and newly settled ones, for
at most $${RECENT_CAP_USD} a week.`;

const POLL_MS = 60_000;
/** Wikimedia asks unregistered tools to go slowly and one at a time. */
const REFERENCE_INTERVAL_MS = 2_000;
/** Questions read only files on GitHub, thousands of them. */
const FILE_INTERVAL_MS = 300;
/** DataCite allows 500 requests in five minutes. */
const PAPER_INTERVAL_MS = 700;
const ARTICLE_INTERVAL_MS = 1_000;
/** OpenAlex allows one search by meaning a second. */
const SEARCH_INTERVAL_MS = 1_500;

const repoRoot = path.resolve(import.meta.dirname, '../../..');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    data: { type: 'string', default: 'data' },
    limit: { type: 'string' },
    wait: { type: 'string', default: '0' },
    by: { type: 'string' },
    writers: { type: 'string' },
    recent: { type: 'boolean', default: false },
    problems: { type: 'string' },
    since: { type: 'string' },
  },
});
const [command, subject, third] = positionals;

function wholeNumber(text: string, name: string): number {
  if (!/^\d+$/.test(text)) throw new Error(`--${name} must be a whole number`);
  return Number(text);
}

const dollars = (usd: number) => `$${usd.toFixed(3)}`;

function describeStatus(state: ExplainState): string {
  const costs = state.published.map((each) => each.usd);
  const total = costs.reduce((sum, usd) => sum + usd, 0);
  const average = costs.length > 0 ? `, ${dollars(total / costs.length)} each on average` : '';
  const active = state.items.map((item) => `${item.problem_id} (${item.stage} ${item.attempt})`);
  const tokens = (key: 'input_tokens' | 'output_tokens') =>
    state.batches.reduce((sum, batch) => sum + (batch.settled?.[key] ?? 0), 0);
  return [
    `Published: ${costs.length}${average}`,
    `Tokens so far: ${tokens('input_tokens')} in, ${tokens('output_tokens')} out`,
    `In progress: ${active.join(', ') || 'none'}`,
    `Given up on: ${state.dropped.length}`,
    ...state.dropped.map((each) => `  ${each.problem_id}: ${each.reasons.join(' | ')}`),
  ].join('\n');
}

async function keepGoing(advance: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + wholeNumber(values.wait, 'wait') * 60_000;
  while ((await advance()) && Date.now() + POLL_MS < deadline) await sleep(POLL_MS);
}

/** What to read about problems that were chosen by hand. */
async function readCuration() {
  const read = (name: string) => readExtraReading(path.join(repoRoot, 'curation', name));
  return {
    file: await read('references.yaml'),
    fields: await read('well-known-fields.yaml'),
    long: await read('well-known-more.yaml'),
  };
}

async function main(): Promise<void> {
  const store = new RecordStore(values.data);
  // Every kind of work keeps its own books, and all of them share the limits.
  const texts = await explainState.read(values.data);
  const questions = await questionState.read(values.data);
  const checkable = await checkableState.read(values.data);
  const answers = await answerState.read(values.data);
  const outcomes = await outcomeState.read(values.data);
  const news = await newsState.read(values.data);
  if (command === 'answers') {
    await answersCommand(subject, {
      store,
      root: values.data,
      papers: createPaperSearch(createHttpClient({ minIntervalMs: SEARCH_INTERVAL_MS })),
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      otherCharges: () => [
        ...texts.batches,
        ...questions.batches,
        ...checkable.batches,
        ...outcomes.batches,
        ...news.batches,
      ],
      keepGoing,
    });
    return;
  }
  if (command === 'news') {
    await newsCommand(subject, {
      store,
      root: values.data,
      problems: values.problems,
      since: values.since,
      otherCharges: () => [
        ...texts.batches,
        ...questions.batches,
        ...checkable.batches,
        ...answers.batches,
        ...outcomes.batches,
      ],
      keepGoing,
    });
    return;
  }
  if (command === 'outcomes') {
    const { file, fields, long } = await readCuration();
    await outcomesCommand(subject, third, {
      store,
      root: values.data,
      reading: [...file, ...fields, ...long],
      reader: createReferenceReader(createHttpClient({ minIntervalMs: REFERENCE_INTERVAL_MS })),
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      otherCharges: () => [
        ...texts.batches,
        ...questions.batches,
        ...checkable.batches,
        ...answers.batches,
        ...news.batches,
      ],
      keepGoing,
    });
    return;
  }
  if (command === 'questions' || command === 'checkable') {
    const common = {
      store,
      root: values.data,
      reader: {
        ...createReferenceReader(createHttpClient({ minIntervalMs: FILE_INTERVAL_MS })),
        read: createReferenceReader(createHttpClient({ minIntervalMs: PAPER_INTERVAL_MS })).read,
        ...createArticleReader(createHttpClient({ minIntervalMs: ARTICLE_INTERVAL_MS })),
        ...createAskedReader(
          createHttpClient({ minIntervalMs: ARTICLE_INTERVAL_MS }),
          mathOverflowIds(await store.read('source_records')),
        ),
      },
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      keepGoing,
    };
    if (command === 'checkable') {
      const otherCharges = () => [
        ...texts.batches,
        ...questions.batches,
        ...answers.batches,
        ...outcomes.batches,
        ...news.batches,
      ];
      await checkableCommand(subject, { ...common, reader: readOnce(common.reader), otherCharges });
      return;
    }
    const otherCharges = () => [
      ...texts.batches,
      ...checkable.batches,
      ...answers.batches,
      ...outcomes.batches,
      ...news.batches,
    ];
    await questionsCommand(subject, third, { ...common, writers: values.writers, otherCharges });
    return;
  }
  if (command === 'money') {
    console.log(await describeMoney(values.data));
    return;
  }
  if (command === 'status') {
    console.log(describeStatus(await explainState.read(values.data)));
    return;
  }

  const data = await store.readAll();
  if (command === 'review' && subject && values.by) {
    markReviewed(data, subject, values.by);
    await store.write('explanations', data.explanations);
    return;
  }
  if (command === 'rewrite' && subject) {
    rewrite(data, subject);
    await store.write('explanations', data.explanations);
    return;
  }
  if (command === 'withdraw' && subject) {
    const withdrawn = withdraw(data, subject);
    await store.write('explanations', data.explanations);
    console.log(`Withdrawn: ${withdrawn.join(', ')}`);
    return;
  }

  const state = await explainState.read(values.data);
  const { file, fields, long } = await readCuration();
  const versions = new CurrentVersions(data);
  const found = recentProblems(data, versions);
  const recent = {
    all: new Set(found.map((each) => each.problem_id)),
    start: values.recent ? pickRecent(data, state, found) : new Set<string>(),
  };
  const extra = new ExtraReading([...file, ...fields, ...long], data, found);
  const mathematics = await readWellKnown(path.join(repoRoot, 'curation/well-known.yaml'));
  const longNames = long.map((each) => each.problem);
  const names = [...mathematics, ...fields.map((each) => each.problem), ...longNames];
  const wellKnown = findWellKnown(names, data);
  const more = new Set(findWellKnown(longNames, data).ids);
  const reader = createReferenceReader(createHttpClient({ minIntervalMs: REFERENCE_INTERVAL_MS }));
  const limit = Math.min(MAX_EXPLAINED, wholeNumber(values.limit ?? `${MAX_EXPLAINED}`, 'limit'));

  if (command === 'plan') {
    const chosen = selectProblems(
      data,
      state,
      versions,
      extra,
      { formal: PROMPTS.formal.version, words: PROMPTS.words.version },
      limit,
      wellKnown.ids,
      more,
      recent,
    );
    for (const each of chosen) {
      const title = data.problems.find((row) => row.id === each.problem_id)?.title;
      console.log(`${each.problem_id}\t${each.reason}\t${title}`);
    }
    for (const name of new Set([...extra.unmatched, ...wellKnown.unmatched])) {
      console.log(`No single problem is called "${name}"`);
    }
    return;
  }
  if (command === 'pack' && subject) {
    const problem = data.problems.find((row) => row.id === subject);
    if (!problem) throw new Error(`There is no problem ${subject}`);
    const pack = await buildPack(problem, data, versions, extra, reader);
    const user = draftRequest(pack);
    const prompt = PROMPTS[pack.wording].draft;
    console.log(`${prompt}\n-----\n${user}`);
    console.error(`At most ${dollars(worstCost(prompt + user))}, normally about a third.`);
    return;
  }
  if (command !== 'run') throw new Error(USAGE);

  const explainer = new Explainer({
    data,
    state,
    extra,
    reader,
    model: createAnthropicModel(),
    limit,
    wellKnown: wellKnown.ids,
    more,
    recent,
    rounds: { formal: 'held-back', words: 'field-texts', more: 'held-back', recent: 'recent' },
    otherCharges: () => [
      ...questions.batches,
      ...checkable.batches,
      ...answers.batches,
      ...outcomes.batches,
      ...news.batches,
    ],
    log: console.log,
    // Explanations first: writing one twice is better than losing one that was paid for.
    save: async () => {
      await store.write('explanations', data.explanations);
      await explainState.write(values.data, state);
    },
  });
  await keepGoing(() => explainer.advance());
  console.log(describeStatus(state));
  console.log(await describeMoney(values.data));
  await tellOwner(explainer.notices);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
