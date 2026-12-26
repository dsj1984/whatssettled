import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { type BatchModel, BatchRejected, type ModelReply, type ModelRequest } from '../model.ts';
import { spentInMonth } from '../money.ts';
import { ReferenceUnavailable } from '../references.ts';
import { addVersion, fakeReader, sampleData } from '../testing.ts';
import arxivPapers from './arxiv-papers.json' with { type: 'json' };
import { emptyQuestionState, type QuestionState } from './state.ts';
import { parseWriters, spread, Trial } from './trial.ts';
import { QuestionWriter, WRITER } from './writer.ts';

const NOW = new Date('2026-12-24T12:00:00Z');
const GOOD = 'Can every even number above 2 be made by adding two prime numbers?';

const answer = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 4_000, output_tokens: 500 },
  usd: 0.013,
});
const issue = answer({ issues: [{ type: 'unclear_question', reason: 'What is a lattice?' }] });

/** Answers from a list for each request ID, or with a good question and a clean check. */
class FakeModel implements BatchModel {
  readonly batches: (readonly ModelRequest[])[] = [];
  readonly #script: Record<string, ModelReply[]>;

  constructor(script: Record<string, ModelReply[]> = {}) {
    this.#script = script;
  }

  async submit(requests: readonly ModelRequest[]): Promise<string> {
    this.batches.push(requests);
    return `batch_${this.batches.length}`;
  }

  async collect(batchId: string): Promise<ReadonlyMap<string, ModelReply>> {
    return new Map(
      (this.batches[Number(batchId.slice(6)) - 1] ?? []).map(({ id, stage }) => [
        id,
        this.#script[id]?.shift() ??
          answer(stage === 'question' ? { question: GOOD } : { issues: [] }),
      ]),
    );
  }

  get ids(): string[] {
    return this.batches.flat().map((request) => request.id);
  }
}

function setup(options: {
  data?: Dataset;
  state?: QuestionState;
  model?: FakeModel;
  more?: Partial<ConstructorParameters<typeof QuestionWriter>[0]>;
}) {
  const { data = sampleData(), state = emptyQuestionState(), model = new FakeModel() } = options;
  const writer = new QuestionWriter({
    data,
    state,
    model,
    reader: fakeReader(),
    save: async () => {},
    now: () => NOW,
    ...options.more,
  });
  return { data, state, model, writer };
}

async function finish(work: { advance(): Promise<boolean> }): Promise<void> {
  for (let turns = 0; await work.advance(); turns += 1) {
    if (turns > 20) throw new Error('The run does not come to an end');
  }
}

function listedBy(source: string, data: Dataset, problem: number): Dataset['positions'][number] {
  const statement = data.statements.find((row) => row.problem_id === `P${problem}`);
  return {
    id: `v_${problem}`,
    statement_id: statement?.id ?? '',
    source_id: source,
    value: 'open',
    original_word: 'Open',
    said_by: null,
    source_url: 'https://example.org/1',
    asserted_at: null,
    observed_at: NOW.toISOString(),
    source_record_version_id: null,
    derived_from_position: null,
    match_rule: 'A9',
  };
}

describe('QuestionWriter', () => {
  it('writes, checks and stores one question, then has nothing left to do', async () => {
    const { data, state, model, writer } = setup({});
    await finish(writer);
    await finish(writer);
    expect(model.ids).toEqual(['P1-question-1', 'P1-question-check-1']);
    expect(model.batches[0]?.[0]?.user).toContain('def Claim1');
    expect(data.questions).toEqual([
      {
        problem_id: 'P1',
        language: 'en',
        text: GOOD,
        based_on_json: ['S11.v1', 'S12.v1'],
        state: 'ai_checked',
        model: WRITER.model,
        prompt_version: expect.stringMatching(/^question-[0-9a-f]{8}$/),
        created_at: NOW.toISOString(),
      },
    ]);
    expect(state.items).toEqual([]);
  });

  it('tells the writer what was wrong, and gives up after three drafts', async () => {
    const model = new FakeModel({
      'P1-question-1': [answer({ question: 'Is this still an open problem?' })],
      'P1-question-check-2': [issue],
      'P1-question-check-3': [issue],
    });
    const { data, state, writer } = setup({ model });
    await finish(writer);
    expect(model.batches[1]?.[0]?.user).toContain('says something about status');
    expect(model.batches[3]?.[0]?.user).toContain('What is a lattice?');
    expect(data.questions).toEqual([]);
    expect(state.dropped[0]?.reasons).toEqual(['unclear_question: What is a lattice?']);
    const calls = model.ids.length;
    await finish(writer);
    expect(model.ids).toHaveLength(calls);
  });

  it('accepts that a wording can say too little', async () => {
    const model = new FakeModel({ 'P1-question-1': [answer({ question: '' })] });
    const { state, writer } = setup({ model });
    await finish(writer);
    expect(model.ids).toHaveLength(1);
    expect(state.dropped).toHaveLength(1);
  });

  it('replaces the question when its statement changes, and no withdrawn one', async () => {
    const data = sampleData(2);
    const { state, writer } = setup({ data });
    await finish(writer);
    const [first, second] = data.questions;
    if (!first || !second) throw new Error('Two questions were expected');
    second.state = 'withdrawn';
    addVersion(data, 'S11', 2);
    addVersion(data, 'S21', 2);
    const model = new FakeModel({ 'P1-question-1': [answer({ question: 'Is it so?' })] });
    await finish(setup({ data, state, model }).writer);
    expect(data.questions).toHaveLength(2);
    expect(first).toMatchObject({ text: 'Is it so?', state: 'ai_checked' });
    expect(first.based_on_json).toContain('S11.v2');
    expect(second.state).toBe('withdrawn');
  });

  it('keeps the old question when a rewrite fails', async () => {
    const { data, state, writer } = setup({});
    await finish(writer);
    Object.assign(data.questions[0] ?? {}, { state: 'out_of_date' });
    const model = new FakeModel({ 'P1-question-1': [answer({ question: '' })] });
    await finish(setup({ data, state, model }).writer);
    expect(data.questions[0]).toMatchObject({ text: GOOD, state: 'ai_checked' });
  });

  it('checks the questions of an older prompt again, and replaces one that fails', async () => {
    const data = sampleData(2);
    const { state, writer } = setup({ data });
    await finish(writer);
    for (const row of data.questions) row.prompt_version = 'question-old';
    const reversed = answer({ issues: [{ type: 'reversed', reason: 'Yes would mean no.' }] });
    const model = new FakeModel({
      'P1-question-check-1': [reversed],
      'P1-question-2': [answer({ question: 'Is it so?' })],
    });
    const second = setup({ data, state, model }).writer;
    expect(second.recheck()).toBe(2);
    expect(second.recheck()).toBe(0);
    await second.advance();
    await second.advance();
    expect(data.questions.map((row) => row.state)).toEqual(['withdrawn', 'ai_checked']);
    await finish(second);
    expect(data.questions.map((row) => row.text)).toEqual(['Is it so?', GOOD]);
    expect(data.questions.every((row) => row.state === 'ai_checked')).toBe(true);
    expect(model.ids).not.toContain('P2-question-1');
    expect(second.recheck()).toBe(0);
  });

  it('says whether a leading negation records an answer or is claimed', async () => {
    const data = sampleData();
    for (const row of data.statement_versions) row.context_json.negated = true;
    expect(await setup({ data }).writer.describe('P1')).toContain(
      'part of what the problem claims',
    );
    data.positions.push({
      statement_id: 'S11',
      value: 'disproved',
    } as Dataset['positions'][number]);
    const text = await setup({ data }).writer.describe('P1');
    expect(text?.split('only records an answer')).toHaveLength(2);
  });

  it('uses the words of a source when there is no formal wording', async () => {
    const data = sampleData();
    for (const row of data.statement_versions) {
      Object.assign(row, { kind: 'natural', language: 'en', body: 'Willpower runs out.' });
    }
    const { model, writer } = setup({ data });
    await finish(writer);
    expect(model.batches[0]?.[0]?.user).toContain('Willpower runs out.');
    expect(model.batches[0]?.[0]?.user).not.toContain('<file>');
    expect(data.questions).toHaveLength(1);
  });

  it('leaves out a problem that a list brought, until its cost is approved', () => {
    const data = sampleData(2);
    data.positions.push(listedBy('a-list', data, 1));
    const { writer } = setup({ data });
    expect(writer.candidates().map((each) => each.problem_id)).toEqual(['P2']);
  });

  it('pays for the problems of approved lists from their own round', async () => {
    const data = sampleData(3);
    data.positions.push(listedBy('qiqcop', data, 1), listedBy('topp', data, 2));
    const { state, writer } = setup({ data });
    await finish(writer);
    expect(data.questions.map((row) => row.problem_id).sort()).toEqual(['P1', 'P2', 'P3']);
    const inRound = state.batches.filter((batch) => batch.round === 'lists');
    expect(inRound.length).toBeGreaterThan(0);
    expect(spentInMonth(inRound, NOW)).toBe(0);
  });

  /** Turns a problem into an entry of a list that gives a name and no wording. */
  function onlyNamed(data: Dataset, problem: number, source: string, url: string): void {
    for (const row of data.statement_versions) {
      if (!row.statement_id.startsWith(`S${problem}`)) continue;
      Object.assign(row, { kind: 'natural', language: 'en', body: null, context_json: { url } });
    }
    data.positions.push(listedBy(source, data, problem));
  }

  it('reads the article about a settled problem that a list only names', async () => {
    const data = sampleData(3);
    // Another field, which the monthly money does not cover.
    data.problem_fields.splice(0, 1, { problem_id: 'P1', field_id: 'physics' });
    onlyNamed(data, 1, 'discarded-theories', 'https://en.wikipedia.org/wiki/Neptunism');
    onlyNamed(data, 2, 'kourovka', 'https://en.wikipedia.org/wiki/Kourovka_Notebook');
    const read: string[] = [];
    const readArticle = async (url: string) => {
      read.push(url);
      return 'Rocks formed from water.';
    };
    const { state, model, writer } = setup({
      data,
      more: { reader: fakeReader({ readArticle }) },
    });
    await finish(writer);
    expect(data.questions.map((row) => row.problem_id).sort()).toEqual(['P1', 'P3']);
    expect(new Set(read)).toEqual(new Set(['https://en.wikipedia.org/wiki/Neptunism']));
    const request = model.batches.flat().find((each) => each.id === 'P1-question-1');
    expect(request?.user).toContain('<article>\nRocks formed from water.');
    expect(state.batches.filter((batch) => batch.round === 'settled')).toHaveLength(2);
  });

  it('asks nothing when the list has no article, or the article is gone', async () => {
    const data = sampleData(2);
    const list = 'https://en.wikipedia.org/wiki/Superseded_theories_in_science';
    onlyNamed(data, 1, 'discarded-theories', list);
    for (const row of data.positions) row.source_url = `${list}#Discarded`;
    onlyNamed(data, 2, 'solved-physics', 'https://en.wikipedia.org/wiki/Gone');
    const reader = fakeReader({ readArticle: async () => null });
    const { state, model, writer } = setup({ data, more: { reader } });
    await finish(writer);
    expect(model.batches).toEqual([]);
    expect(state.dropped.map((each) => each.problem_id)).toEqual(['P2']);
  });

  it('reads the abstract behind a chosen problem from arXiv, and pays from its round', async () => {
    const data = sampleData(3);
    // The most cited paper, one that nobody chose, and one of the second round.
    for (const [problem, paper] of [
      [1, arxivPapers[0]],
      [2, '9999.99999'],
      [3, arxivPapers[1_500]],
    ] as const) {
      const ids = data.statements.flatMap((row) =>
        row.problem_id === `P${problem}` ? row.id : [],
      );
      data.positions.push(listedBy('left-to-solve', data, problem));
      for (const [index, row] of data.statement_versions.entries()) {
        if (!ids.includes(row.statement_id)) continue;
        data.statement_versions[index] = {
          ...row,
          kind: 'natural',
          language: 'en',
          lean_name: null,
          body: 'We conjecture that this bound is sharp.',
          context_json: { url: `https://arxiv.org/abs/${paper}` },
          source_record_version_id: `arxiv-problems:${paper}@1`,
        };
      }
    }
    const read = async (url: string) => ({
      origin: 'arxiv' as const,
      title: '',
      url,
      revision: '',
      text: 'We bound the number of primes.',
    });
    const reader = { ...fakeReader(), read };
    const { state, model, writer } = setup({ data, more: { reader } });
    await finish(writer);
    expect(model.ids.toSorted()).toEqual([
      'P1-question-1',
      'P1-question-check-1',
      'P3-question-1',
      'P3-question-check-1',
    ]);
    const request = model.batches.flat().find(({ id }) => id === 'P1-question-1');
    expect(request?.user).toContain('We bound the number of primes.');
    expect(state.batches.map((batch) => batch.round).toSorted()).toEqual([
      'arxiv',
      'arxiv',
      'arxiv-rest',
      'arxiv-rest',
    ]);
  });

  it('reads what MathOverflow asks, and pays with the extra key alone', async () => {
    const data = sampleData(1);
    for (const row of data.statement_versions) {
      const source_record_version_id = `mathoverflow:${row.statement_id.slice(1)}@1`;
      Object.assign(row, { kind: 'natural', language: 'en', body: null, source_record_version_id });
    }
    const read: string[] = [];
    const readAsked = async (id: string) => {
      read.push(id);
      return 'Is it true?';
    };
    const run = async (more: Partial<Parameters<typeof setup>[0]['more']>, has = true) => {
      const model = Object.assign(new FakeModel(), {
        has: (key: string) => key === 'usual' || has,
      });
      const { state, writer } = setup({
        data: structuredClone(data),
        model,
        more: { reader: fakeReader({ readAsked }), ...more },
      });
      await finish(writer);
      return { state, model };
    };
    // The usual key has nothing left under its ceiling, which must not matter.
    const charge = { submitted_at: '2026-12-25T20:00:00Z', reserved_usd: 0 };
    const usual = { ...charge, settled: { usd: 110 }, round: 'texts' as const };
    const { state, model } = await run({ otherCharges: () => [usual] });
    expect(model.batches.flat()[0]?.user).toContain('<asked>\nIs it true?');
    expect(new Set(read).size).toBe(1);
    expect(state.batches.map((batch) => batch.round)).toEqual(['mathoverflow', 'mathoverflow']);

    expect((await run({}, false)).model.batches).toEqual([]);
    const extra = { ...charge, settled: { usd: 199.99 }, round: 'mathoverflow' as const };
    expect((await run({ otherCharges: () => [extra] })).model.batches).toEqual([]);
  });

  it('goes on with the usual key when the extra one is refused', async () => {
    const data = sampleData(2);
    for (const row of data.statement_versions.filter((each) => each.statement_id < 'S2')) {
      const source_record_version_id = `mathoverflow:${row.statement_id.slice(1)}@1`;
      Object.assign(row, { kind: 'natural', language: 'en', body: null, source_record_version_id });
    }
    const model = new FakeModel();
    const submit = model.submit.bind(model);
    model.submit = async (requests, key?: string) => {
      if (key === 'extra') throw new BatchRejected('no credit');
      return submit(requests);
    };
    const { state, writer } = setup({ data, model });
    await finish(writer);
    expect(data.questions.map((row) => row.problem_id)).toEqual(['P2']);
    expect(state.batches.every((batch) => batch.round === undefined)).toBe(true);
  });

  it('stays under the ceiling over all spending until it ends', async () => {
    const sentOn = async (day: string) => {
      const now = new Date(day);
      const others = [
        {
          submitted_at: '2026-12-26T00:00:00Z',
          reserved_usd: 110,
          settled: { usd: 109.99 },
          round: 'texts' as const,
        },
      ];
      const { model, writer } = setup({ more: { now: () => now, otherCharges: () => others } });
      await finish(writer);
      return model.batches.length;
    };
    expect(await sentOn('2027-01-10T00:00:00Z')).toBe(0);
    expect(await sentOn('2027-01-20T00:00:00Z')).toBeGreaterThan(0);
  });

  it('stops when the round is spent, and goes on with other problems', async () => {
    const at = NOW.toISOString();
    const spent = {
      id: 'batch_old',
      submitted_at: at,
      reserved_usd: 12,
      settled: { usd: 12, input_tokens: 1, output_tokens: 1, at },
      round: 'lists' as const,
    };
    const data = sampleData(3);
    data.positions.push(listedBy('qiqcop', data, 1));
    const { writer } = setup({ data, state: { ...emptyQuestionState(), batches: [spent] } });
    await finish(writer);
    expect(data.questions.map((row) => row.problem_id).sort()).toEqual(['P2', 'P3']);
  });

  it('leaves out a field until its cost is approved, also when a problem is in two', async () => {
    const data = sampleData(3);
    data.problem_fields.splice(1, 1, { problem_id: 'P2', field_id: 'physics/optics' });
    data.problem_fields.push({ problem_id: 'P3', field_id: 'physics' });
    const { writer } = setup({ data });
    expect(writer.candidates().map((each) => each.problem_id)).toEqual(['P1']);
  });

  it('still covers a problem of mathematics that is in the theory of computing too', () => {
    const data = sampleData(2);
    data.problem_fields.push({ problem_id: 'P1', field_id: 'computer-science/theory' });
    const { writer } = setup({ data });
    expect(writer.candidates().map((each) => each.problem_id)).toEqual(['P1', 'P2']);
  });

  it('asks nothing about a finding known only by the title of its paper', async () => {
    const data = sampleData();
    for (const row of data.statement_versions) {
      const context_json = { basis: 'title' };
      Object.assign(row, { kind: 'natural', language: 'en', body: 'A title.', context_json });
    }
    const { model, writer } = setup({ data });
    await finish(writer);
    expect(model.batches).toHaveLength(0);
  });

  it('asks nothing about a list entry that we worded ourselves', async () => {
    const data = sampleData();
    for (const row of data.statement_versions) {
      const context_json = { our_words: true };
      Object.assign(row, { kind: 'natural', language: 'en', body: 'A title.', context_json });
    }
    const { model, writer } = setup({ data });
    await finish(writer);
    expect(model.batches).toHaveLength(0);
  });

  it('asks nothing about a problem without a text we may read, or with an explanation', async () => {
    const silent = sampleData();
    for (const row of silent.statement_versions) row.body = null;
    const first = setup({ data: silent });
    expect(await first.writer.advance()).toBe(false);

    const explained = sampleData();
    explained.explanations.push({
      problem_id: 'P1',
      language: 'en',
      state: 'ai_checked',
    } as Dataset['explanations'][number]);
    const second = setup({ data: explained });
    expect(await second.writer.advance()).toBe(false);
  });

  it('waits when a file cannot be read', async () => {
    const reader = {
      ...fakeReader(),
      readSourceFile: async () => {
        throw new ReferenceUnavailable('down');
      },
    };
    const { state, model, writer } = setup({ more: { reader } });
    expect(await writer.advance()).toBe(false);
    expect(model.batches).toEqual([]);
    expect(state.items).toHaveLength(1);
  });

  it('stays under the cap that it shares with explanations', async () => {
    const now = new Date('2027-01-10T00:00:00Z');
    const spent = {
      submitted_at: '2027-01-01T00:00:00Z',
      reserved_usd: 9.7,
      settled: { usd: 9.7 },
    };
    const { state, model, writer } = setup({
      data: sampleData(9),
      more: { now: () => now, otherCharges: () => [spent] },
    });
    await writer.advance();
    expect(model.ids.length).toBeGreaterThan(0);
    expect(model.ids.length).toBeLessThan(9);
    expect(9.7 + spentInMonth(state.batches, now)).toBeLessThanOrEqual(10);
  });
});

describe('Trial', () => {
  it('compares models on the same problems, publishes nothing and reports every cost', async () => {
    const data = sampleData(4);
    const model = new FakeModel();
    let booked = 0;
    const trial = new Trial({
      data,
      model,
      reader: fakeReader(),
      problems: spread(setup({ data }).writer.candidates(), 2),
      writers: [WRITER, { ...WRITER, model: 'claude-haiku-5-5' }],
      otherCharges: () => [],
      save: async (batches) => {
        booked = batches.length;
      },
    });
    await finish(trial);
    expect(data.questions).toEqual([]);
    expect(booked).toBe(4);
    const settings = model.batches.map((batch) => batch[0]?.settings?.model);
    expect(settings.filter((name) => name === 'claude-haiku-5-5')).toHaveLength(1);
    expect(trial.report()).toContain('claude-haiku-5-5 (low): 2 written');
    expect(trial.report()).toContain('- P3 Problem 3');
  });

  it('reads which models to compare', () => {
    const writers = parseWriters('opus,sonnet:medium,haiku:high');
    expect(writers.map(({ model, effort }) => `${model} ${effort}`)).toEqual([
      'claude-opus-5-6 low',
      'claude-sonnet-5-6 medium',
      'claude-haiku-5-5 high',
    ]);
    expect(() => parseWriters('gemma')).toThrow('no model "gemma"');
    expect(() => parseWriters('opus:lots')).toThrow('no effort "lots"');
  });
});
