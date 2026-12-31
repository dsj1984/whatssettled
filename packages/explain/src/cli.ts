import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createHttpClient } from '@whatssettled/adapter-kit';
import { type Dataset, medicalProblems } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { Explainer } from './advance.ts';
import { ANSWERS_USAGE, answersCommand } from './answers/cli.ts';
import { createPaperSearch } from './answers/papers.ts';
import { createArticleReader } from './article.ts';
import { pickBest, readBestQuestions } from './best-questions.ts';
import { describeMoney, readOtherCharges } from './books.ts';
import { createBriefReader } from './brief.ts';
import { CHECKABLE_USAGE, checkableCommand } from './checkable/cli.ts';
import { markReviewed, rewrite, withdraw } from './decide.ts';
import { EXACT_USAGE, exactCommand } from './exact/cli.ts';
import { ExtraReading, readExtraReading } from './extra-reading.ts';
import { tellOwner } from './limits.ts';
import { createAnthropicModel } from './model.ts';
import { RECENT_CAP_USD, WRITING_CAP_USD, worstCost } from './money.ts';
import { NEWS_USAGE, newsCommand } from './news/cli.ts';
import { OUTCOMES_USAGE, outcomesCommand } from './outcomes/cli.ts';
import { buildPack } from './pack.ts';
import { PARTS_USAGE, partsCommand } from './parts/cli.ts';
import { draftRequest, PROMPT_VERSIONS, promptsFor } from './prompts.ts';
import { createAskedReader, mathOverflowIds } from './questions/asked.ts';
import { QUESTIONS_USAGE, questionsCommand, readOnce } from './questions/cli.ts';
import { createPosedReader, posedByProblem } from './questions/posed.ts';
import { pickRecent, recentProblems } from './recent.ts';
import { createReferenceReader } from './references.ts';
import { MAX_EXPLAINED, selectProblems } from './select.ts';
import { type ExplainState, explainState } from './state.ts';
import { CurrentVersions } from './versions.ts';
import { VOLUNTEERS_USAGE, volunteersCommand } from './volunteers/cli.ts';
import { findWellKnown, readWellKnown } from './well-known.ts';
import { YEARS_USAGE, yearsCommand } from './years/cli.ts';

const USAGE = `Usage:
  pnpm explain run [--data dir] [--limit n] [--wait minutes] [--recent] [--posed what] [--best what]
  pnpm explain plan [--data dir] [--limit n] [--recent] [--posed what] [--best what]   what would be written next. Costs nothing
  pnpm explain pack <problem> [--data dir]         prints the first request. Costs nothing
  pnpm explain status [--data dir]                 what was spent, and what was given up on
  pnpm explain money [--data dir]                  what every job has spent
  pnpm explain review <explanation> --by <actor>   a named person has read it
  pnpm explain rewrite <explanation>               asks for a better version in the next run
  pnpm explain withdraw <explanation>              takes it off its page
${QUESTIONS_USAGE}
${CHECKABLE_USAGE}
${ANSWERS_USAGE}
${OUTCOMES_USAGE}
${PARTS_USAGE}
${EXACT_USAGE}
${NEWS_USAGE}
${YEARS_USAGE}
${VOLUNTEERS_USAGE}

--data defaults to ./data. "run" needs an API key and spends money, up to
$${WRITING_CAP_USD} a month. --limit is how many problems may have an explanation, at most ${MAX_EXPLAINED}.
--recent also starts on notable new problems and newly settled ones, for
at most $${RECENT_CAP_USD} a week.
--posed also starts on problems from the science lists of Left to Solve: a number of them, or
their ids with commas between.
--best also starts on problems of curation/best-questions.yaml: how many, or ids.`;

const POLL_MS = 60_000;
/** Wikimedia asks unregistered tools to go slowly and one at a time. */
const REFERENCE_INTERVAL_MS = 2_000;
/** Questions read only files on GitHub, thousands of them. */
const FILE_INTERVAL_MS = 300;
/** DataCite allows 500 requests in five minutes. */
const PAPER_INTERVAL_MS = 700;
const ARTICLE_INTERVAL_MS = 1_000;
/** Left to Solve asks programs for one request every few seconds. */
const POSED_INTERVAL_MS = 3_000;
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
    count: { type: 'boolean', default: false },
    posed: { type: 'string' },
    best: { type: 'string' },
    problems: { type: 'string' },
    since: { type: 'string' },
    blind: { type: 'string' },
  },
});
const [command, subject, third] = positionals;

function wholeNumber(text: string, name: string): number {
  if (!/^\d+$/.test(text)) throw new Error(`--${name} must be a whole number`);
  return Number(text);
}

/** The posed problems to start on: as many as `wanted` says, or those it names. */
function pickPosed(wanted: string, data: Dataset, state: ExplainState, versions: CurrentVersions) {
  const all = [...posedByProblem(data, versions).keys()];
  if (!/^\d*$/.test(wanted)) {
    const names = wanted.split(',').map((name) => name.trim());
    const unknown = names.filter((name) => !all.includes(name));
    if (unknown.length > 0) throw new Error(`Not posed problems: ${unknown.join(', ')}`);
    return names;
  }
  const done = new Set(
    [...data.explanations, ...state.items, ...state.dropped].map((row) => row.problem_id),
  );
  const medical = medicalProblems(data);
  return all.filter((id) => !done.has(id) && !medical.has(id)).slice(0, Number(wanted));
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
  if (command === 'answers') {
    await answersCommand(subject, {
      store,
      root: values.data,
      papers: createPaperSearch(createHttpClient({ minIntervalMs: SEARCH_INTERVAL_MS })),
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      otherCharges: await readOtherCharges(values.data, 'answers'),
      keepGoing,
    });
    return;
  }
  if (command === 'volunteers') {
    await volunteersCommand(store, values.data, values.count);
    return;
  }
  if (command === 'news') {
    await newsCommand(subject, {
      store,
      root: values.data,
      problems: values.problems,
      since: values.since,
      otherCharges: await readOtherCharges(values.data, 'news'),
      keepGoing,
    });
    return;
  }
  if (command === 'years') {
    await yearsCommand(subject, {
      store,
      root: values.data,
      reader: createReferenceReader(createHttpClient({ minIntervalMs: REFERENCE_INTERVAL_MS })),
      problems: values.problems,
      blind: values.blind,
      otherCharges: await readOtherCharges(values.data, 'years'),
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
      otherCharges: await readOtherCharges(values.data, 'outcomes'),
      keepGoing,
    });
    return;
  }
  if (command === 'parts') {
    await partsCommand(subject, third, {
      store,
      root: values.data,
      reader: createReferenceReader(createHttpClient({ minIntervalMs: FILE_INTERVAL_MS })),
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      otherCharges: await readOtherCharges(values.data, 'parts'),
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
        ...createPosedReader(createHttpClient({ minIntervalMs: POSED_INTERVAL_MS })),
      },
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      keepGoing,
    };
    if (command === 'checkable') {
      const otherCharges = await readOtherCharges(values.data, 'checkable');
      await checkableCommand(subject, { ...common, reader: readOnce(common.reader), otherCharges });
      return;
    }
    const otherCharges = await readOtherCharges(values.data, 'questions');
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
  const bestFile = await readBestQuestions(path.join(repoRoot, 'curation/best-questions.yaml'));
  const bestLinks = bestFile.map(({ id, read }) => ({ problem_id: id, links: read }));
  const extra = new ExtraReading([...file, ...fields, ...long], data, [...found, ...bestLinks]);
  const mathematics = await readWellKnown(path.join(repoRoot, 'curation/well-known.yaml'));
  const longNames = long.map((each) => each.problem);
  const names = [...mathematics, ...fields.map((each) => each.problem), ...longNames];
  const wellKnown = findWellKnown(names, data);
  const more = new Set(findWellKnown(longNames, data).ids);
  const posed = pickPosed(values.posed ?? '0', data, state, versions);
  const best = pickBest(bestFile, values.best ?? '0', data, state);
  const reader = {
    ...createReferenceReader(createHttpClient({ minIntervalMs: REFERENCE_INTERVAL_MS })),
    ...createAskedReader(
      createHttpClient({ minIntervalMs: REFERENCE_INTERVAL_MS }),
      mathOverflowIds(data.source_records),
    ),
    ...createBriefReader(createHttpClient({ minIntervalMs: POSED_INTERVAL_MS })),
  };
  if (command === 'exact') {
    await exactCommand(subject, {
      store,
      root: values.data,
      data,
      extra,
      reader,
      limit: values.limit === undefined ? null : wholeNumber(values.limit, 'limit'),
      otherCharges: await readOtherCharges(values.data, 'exact'),
      keepGoing,
    });
    return;
  }
  const limit = Math.min(MAX_EXPLAINED, wholeNumber(values.limit ?? `${MAX_EXPLAINED}`, 'limit'));

  if (command === 'plan') {
    const chosen = selectProblems(
      data,
      state,
      versions,
      extra,
      PROMPT_VERSIONS,
      limit,
      wellKnown.ids,
      more,
      recent,
      posed,
      best,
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
    const pack = await buildPack(problem, data, versions, extra, reader, undefined, best.exact);
    const user = draftRequest(pack);
    const prompt = promptsFor(pack).draft;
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
    posed,
    best,
    rounds: {
      formal: 'held-back',
      words: 'field-texts',
      more: 'held-back',
      recent: 'recent',
      posed: 'full-details',
      best: 'full-details',
    },
    otherCharges: await readOtherCharges(values.data, 'explanations'),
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
