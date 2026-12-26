import { describe, expect, it } from 'vitest';
import type { BatchModel, ModelReply, ModelRequest } from '../model.ts';
import type { Key } from '../money.ts';
import { ReferenceUnavailable } from '../references.ts';
import { putInWords, sampleData } from '../testing.ts';
import { AnswerFinder } from './finder.ts';
import { createPaperSearch, type Paper, type PaperSearch } from './papers.ts';
import { emptyAnswerState } from './state.ts';

const NOW = new Date('2026-12-26T12:00:00Z');
const RESULT = 'We show that wet sand cools reefs by two degrees.';
const paper = (id: string, changes: Partial<Paper> = {}): Paper => ({
  id,
  doi: `10.1/${id}`,
  title: `Paper ${id}`,
  year: 2025,
  abstract: `Reefs are warm. ${RESULT} More work is needed.`,
  ...changes,
});

const answer = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.004,
});
const found = (verdict: string, quote = RESULT, number = 2) =>
  answer({ verdict, papers: [{ number, quote }], finding: 'Wet sand cools reefs.' });
const nothing = (verdict: string) => answer({ verdict, papers: [], finding: '' });
const check = (verdict: string) => answer({ verdict, reason: 'It says so.' });
const NO_REPLY: ModelReply = { ...answer(null), reason: 'stopped with refusal', usd: 0 };

/** Problems outside mathematics, each from a list of open questions. */
function openQuestions(count: number) {
  const data = sampleData(count);
  data.statements = data.statements.filter(({ id }) => id.endsWith('1'));
  for (const { id } of data.problems) putInWords(data, id);
  for (const record of data.source_record_versions) {
    const id = record.id.replace('formal-conjectures', 'earth-questions');
    for (const version of data.statement_versions) {
      if (version.source_record_version_id === record.id) version.source_record_version_id = id;
    }
    record.id = id;
    record.fields_json = { doi: '10.1/ASKS', paper: 'Open questions on reefs', year: '2021' };
  }
  return data;
}

function setup(
  script: Record<string, ModelReply[]>,
  options: { count?: number; limit?: number; failures?: number } = {},
) {
  const sent: { request: ModelRequest; key: Key }[] = [];
  const batches: ReadonlyMap<string, ModelReply>[] = [];
  const model: BatchModel = {
    async submit(requests, key) {
      sent.push(...requests.map((request) => ({ request, key })));
      batches.push(
        new Map(
          requests.map(({ id }) => {
            const reply = script[id]?.shift();
            if (!reply) throw new Error(`Nothing is scripted for ${id}`);
            return [id, reply];
          }),
        ),
      );
      return `batch-${batches.length}`;
    },
    collect: async (id) => batches[Number(id.split('-')[1]) - 1] ?? null,
  };
  const asked: { question: string; since: number; until: number }[] = [];
  const all = [paper('ASKS'), paper('W1', { title: 'Other' }), paper('W2')];
  let failures = options.failures ?? 0;
  const papers: PaperSearch = {
    search: async (question, since, until) => {
      if (failures-- > 0) throw new ReferenceUnavailable('Could not search');
      asked.push({ question, since, until });
      return all;
    },
    byId: async (ids) => all.filter(({ id }) => ids.includes(id)),
  };
  const data = openQuestions(options.count ?? 1);
  const state = emptyAnswerState();
  const finder = new AnswerFinder({
    data,
    state,
    papers,
    model,
    limit: options.limit ?? 10,
    save: async () => {},
    now: () => NOW,
  });
  const finish = async () => {
    while (await finder.advance());
  };
  return { data, state, finder, sent, asked, finish };
}

describe('AnswerFinder', () => {
  it('records an answer when both readers find it, on the extra key', async () => {
    const { state, sent, asked, finish } = setup({
      'P1-answers': [found('answered')],
      'P1-answers-check': [check('answered')],
    });
    await finish();
    expect(state.results).toMatchObject([
      {
        problem_id: 'P1',
        verdict: 'answered',
        finding: 'Wet sand cools reefs.',
        papers: [{ id: 'W2', doi: '10.1/W2', quote: RESULT }],
      },
    ]);
    expect(state.items).toEqual([]);
    expect(sent.map(({ key }) => key)).toEqual(['extra', 'extra']);
    expect(asked).toMatchObject([{ since: 2021, until: 2026 }]);
  });

  it('does not offer the paper that asks the question', async () => {
    const { sent, finish } = setup({ 'P1-answers': [nothing('not_answered')] });
    await finish();
    expect(sent[0]?.request.user).toContain('[2] Paper W2');
    expect(sent[0]?.request.user).not.toContain('Paper ASKS');
  });

  it('keeps the weaker claim when the readers differ', async () => {
    const { state, finish } = setup(
      {
        'P1-answers': [found('answered')],
        'P1-answers-check': [check('partly')],
        'P2-answers': [found('partly')],
        'P2-answers-check': [check('answered')],
        'P3-answers': [found('answered')],
        'P3-answers-check': [check('not_answered')],
      },
      { count: 3 },
    );
    await finish();
    const verdicts = Object.fromEntries(
      state.results.map(({ problem_id, verdict }) => [problem_id, verdict]),
    );
    expect(verdicts).toEqual({ P1: 'partly', P2: 'partly', P3: 'not_answered' });
  });

  it.each([
    ['a quote that is not in the abstract', found('answered', 'Reefs are cold.')],
    ['an empty quote', found('answered', '')],
    ['a paper that was not on the list', found('answered', RESULT, 9)],
  ])('refuses %s', async (_, reply) => {
    const { state, sent, finish } = setup({ 'P1-answers': [reply] });
    await finish();
    expect(state.results).toMatchObject([{ verdict: 'failed' }]);
    expect(sent).toHaveLength(1);
  });

  it('asks once more when no answer came, and then gives up', async () => {
    const { state, sent, finish } = setup({ 'P1-answers': [NO_REPLY, NO_REPLY] });
    await finish();
    expect(sent).toHaveLength(2);
    expect(state.results).toMatchObject([{ verdict: 'failed', reason: 'stopped with refusal' }]);
  });

  it('goes on when the search is back', async () => {
    const { state, finish } = setup({ 'P1-answers': [nothing('too_broad')] }, { failures: 2 });
    await finish();
    expect(state.results).toMatchObject([{ problem_id: 'P1', verdict: 'too_broad' }]);
  });

  it('takes no more than the limit, and none from other lists', async () => {
    const { data, sent, finder } = setup({}, { count: 3, limit: 0 });
    expect(finder.candidates()).toHaveLength(3);
    await finder.advance();
    expect(sent).toEqual([]);
    for (const version of data.statement_versions) version.source_record_version_id = null;
    const other = new AnswerFinder({
      data,
      state: emptyAnswerState(),
      papers: { search: async () => [], byId: async () => [] },
      model: { submit: async () => 'x', collect: async () => null },
      limit: 3,
      save: async () => {},
    });
    expect(other.candidates()).toEqual([]);
  });
});

describe('createPaperSearch', () => {
  it('puts abstracts together, and drops doubles and papers without one', async () => {
    const words = Object.fromEntries(Array.from({ length: 60 }, (_, n) => [`word${n}`, [n + 2]]));
    const work = (id: string, title: string, index: Record<string, number[]> | null) => ({
      id: `https://openalex.org/${id}`,
      doi: 'https://doi.org/10.1/x',
      title,
      publication_year: 2024,
      abstract_inverted_index: index,
    });
    const urls: string[] = [];
    const search = createPaperSearch({
      get: async (url) => {
        urls.push(url);
        const results = [
          work('W1', 'Reefs', { sand: [1], Wet: [0], ...words }),
          work('W2', 'reefs', { sand: [1], Wet: [0], ...words }),
          work('W3', 'Sand', null),
        ];
        return { status: 200, body: JSON.stringify({ results }), etag: null };
      },
    });
    const papers = await search.search('What cools reefs?', 2024, 2026);
    expect(papers).toMatchObject([{ id: 'W1', doi: '10.1/x', title: 'Reefs', year: 2024 }]);
    expect(papers[0]?.abstract).toMatch(/^Wet sand word0 word1/);
    expect(new URL(urls[0] ?? '').searchParams.get('filter')).toContain(
      'publication_year:2024|2025|2026',
    );
  });
});
