import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { Explainer } from './advance.ts';
import { markReviewed, rewrite, withdraw } from './decide.ts';
import { ExtraReading } from './extra-reading.ts';
import { type BatchModel, BatchRejected, type ModelReply, type ModelRequest } from './model.ts';
import { leftInRound, spentInMonth } from './money.ts';
import { PROMPTS } from './prompts.ts';
import { ReferenceUnavailable } from './references.ts';
import type { Draft } from './schema.ts';
import { type ExplainState, emptyState } from './state.ts';
import {
  addVersion,
  fakeReader,
  goodDraft,
  pose,
  putInWords,
  sampleData,
  WIKIPEDIA_URL,
} from './testing.ts';

const USAGE = { input_tokens: 14_000, output_tokens: 5_000 };
const NOW = new Date('2026-12-24T12:00:00Z');

const answer = (json: unknown): ModelReply => ({ json, reason: null, usage: USAGE, usd: 0.078 });
const silence: ModelReply = {
  json: null,
  reason: 'stopped with refusal',
  usage: USAGE,
  usd: 0.078,
};
const noIssues = answer({ issues: [] });
const issue = (type: string) => answer({ issues: [{ type, quote: 'x', reason: 'It is wrong.' }] });

/** Answers from a list for each request ID, or with a good draft and a clean check. */
class FakeModel implements BatchModel {
  readonly batches: ModelRequest[][] = [];
  running = false;
  readonly #script: Record<string, ModelReply[]>;

  constructor(script: Record<string, ModelReply[]> = {}) {
    this.#script = script;
  }

  async submit(requests: readonly ModelRequest[]): Promise<string> {
    this.batches.push([...requests]);
    return `batch_${this.batches.length}`;
  }

  async collect(batchId: string): Promise<ReadonlyMap<string, ModelReply> | null> {
    if (this.running) return null;
    const requests = this.batches[Number(batchId.slice(6)) - 1] ?? [];
    return new Map(
      requests.map(({ id, stage }) => {
        const problem = Number(/^P(\d+)/.exec(id)?.[1]);
        const usual = stage === 'draft' ? answer(goodDraft(problem)) : noIssues;
        return [id, this.#script[id]?.shift() ?? usual];
      }),
    );
  }

  get ids(): string[][] {
    return this.batches.map((batch) => batch.map((request) => request.id));
  }
}

interface Setup {
  data?: Dataset;
  state?: ExplainState;
  model?: BatchModel;
  options?: Partial<ConstructorParameters<typeof Explainer>[0]>;
}

function setup({
  data = sampleData(),
  state = emptyState(),
  model = new FakeModel(),
  options,
}: Setup) {
  const saves: string[] = [];
  const explainer = new Explainer({
    data,
    state,
    model,
    extra: new ExtraReading([], data),
    reader: fakeReader(),
    save: async () => void saves.push(JSON.stringify(state)),
    now: () => NOW,
    ...options,
  });
  return { data, state, saves, explainer };
}

async function finish(explainer: Explainer): Promise<void> {
  for (let turns = 0; await explainer.advance(); turns += 1) {
    if (turns > 20) throw new Error('The run does not come to an end');
  }
}

const badDraft = (): Draft => ({ ...goodDraft(), parts: [] });

describe('Explainer', () => {
  it('drafts, checks and publishes, then has nothing left to do', async () => {
    const model = new FakeModel();
    const { data, state, explainer } = setup({ model });
    await finish(explainer);
    expect(model.ids).toEqual([['P1-draft-1'], ['P1-check-1']]);
    expect(data.explanations).toHaveLength(1);
    expect(data.explanations[0]).toMatchObject({
      id: 'P1.en.v1',
      state: 'ai_checked',
      reviewer_id: null,
      based_on_json: ['S11.v1', 'S12.v1'],
      citations_json: [
        { id: 'formal', title: 'Formal Conjectures' },
        { id: 'wikipedia', url: WIKIPEDIA_URL },
      ],
    });
    expect(state.published[0]?.usd).toBeCloseTo(0.156);
    expect(state.published[0]?.entries[1]).toMatchObject({ revision: '1234' });
    await finish(explainer);
    expect(model.batches).toHaveLength(2);
  });

  it('gives the model the formal wording, the file and the article, and stores none of the texts', async () => {
    const model = new FakeModel();
    const { state, explainer } = setup({ model });
    await finish(explainer);
    const user = model.batches[0]?.[0]?.user ?? '';
    for (const part of [': Claim1 E', '(E : Curve)', 'def Claim1', 'An article about']) {
      expect(user).toContain(part);
    }
    expect(JSON.stringify(state)).not.toContain('An article about');
  });

  it('redrafts once with the problems found by the rules, without paying for a check', async () => {
    const model = new FakeModel({ 'P1-draft-1': [answer(badDraft())] });
    const { data, explainer } = setup({ model });
    await finish(explainer);
    expect(model.ids.flat()).toEqual(['P1-draft-1', 'P1-draft-2', 'P1-check-2']);
    expect(model.batches[1]?.[0]?.user).toContain('parts must describe each of these once');
    expect(data.explanations).toHaveLength(1);
  });

  it.each([
    'wrong_statement',
    'unsupported_fact',
    'overclaim',
    'status_leak',
    'invented_application',
    'unclear_question',
  ])('never publishes a text with an unfixed %s', async (type) => {
    const model = new FakeModel({
      'P1-check-1': [issue(type)],
      'P1-check-2': [issue(type)],
      'P1-check-3': [issue(type)],
    });
    const { data, state, explainer } = setup({ model });
    await finish(explainer);
    expect(data.explanations).toEqual([]);
    expect(state.dropped[0]?.reasons[0]).toContain(type);
    await finish(explainer);
    expect(model.batches).toHaveLength(6);
  });

  it('mends a redraft that explains a term at too great a length, and pays for no third', async () => {
    const wordy = (attempt: number) => {
      const draft = goodDraft();
      const meaning = `${'A curve with a very long story '.repeat(6)}ends here.`;
      draft.terms.push({ term: `Curve ${attempt}`, meaning });
      return answer(draft);
    };
    const model = new FakeModel({ 'P1-draft-1': [wordy(1)], 'P1-draft-2': [wordy(2)] });
    const { data, explainer } = setup({ model });
    await finish(explainer);
    expect(model.ids.flat()).toEqual(['P1-draft-1', 'P1-draft-2', 'P1-check-2']);
    expect(data.explanations[0]?.body_json.terms).toEqual(goodDraft().terms);
  });

  it('falls back on the checked question of the page when only that line stays unclear', async () => {
    const unclear = () =>
      new FakeModel({
        'P1-check-1': [issue('unclear_question')],
        'P1-check-2': [issue('unclear_question')],
        'P1-check-3': [issue('unclear_question')],
      });
    const data = sampleData();
    const text = 'Can counting tell how many solutions an equation has?';
    data.questions.push({
      problem_id: 'P1',
      language: 'en',
      text,
      based_on_json: ['S11.v1'],
      state: 'ai_checked',
      model: 'claude-opus-5-6',
      prompt_version: 'q1',
      created_at: '2026-12-24T00:00:00Z',
    });
    await finish(setup({ data, model: unclear() }).explainer);
    expect(data.explanations[0]?.body_json.one_line.text).toBe(text);
  });

  it('publishes when the third draft is right', async () => {
    const model = new FakeModel({
      'P1-check-1': [issue('overclaim')],
      'P1-check-2': [issue('status_leak')],
    });
    const { data, state, explainer } = setup({ model });
    await finish(explainer);
    expect(data.explanations).toHaveLength(1);
    expect(state.published[0]).toMatchObject({ attempt: 3, notes: [] });
  });

  it('publishes despite a remark on reading level, and keeps the remark', async () => {
    const model = new FakeModel({ 'P1-check-1': [issue('reading_level')] });
    const { data, state, explainer } = setup({ model });
    await finish(explainer);
    expect(data.explanations).toHaveLength(1);
    expect(state.published[0]?.notes[0]).toContain('reading_level');
  });

  it('asks again once when there is no answer, then gives up', async () => {
    const once = setup({ model: new FakeModel({ 'P1-check-1': [silence] }) });
    await finish(once.explainer);
    expect(once.data.explanations).toHaveLength(1);

    const twice = setup({ model: new FakeModel({ 'P1-draft-1': [silence, silence] }) });
    await finish(twice.explainer);
    expect(twice.data.explanations).toEqual([]);
    expect(twice.state.dropped[0]?.reasons).toEqual(['stopped with refusal']);
  });

  it('carries on from the saved state in a new run', async () => {
    const model = new FakeModel();
    const data = sampleData();
    const first = setup({ data, model });
    await first.explainer.advance();
    model.running = true;
    expect(await first.explainer.advance()).toBe(true);
    model.running = false;
    const saved = JSON.parse(first.saves.at(-1) ?? '') as ExplainState;
    await finish(setup({ data, model, state: saved }).explainer);
    expect(model.ids).toEqual([['P1-draft-1'], ['P1-check-1']]);
    expect(data.explanations).toHaveLength(1);
  });

  it('writes a new version when a statement is reworded', async () => {
    const data = sampleData();
    const model = new FakeModel();
    const { state, explainer } = setup({ data, model });
    await finish(explainer);
    addVersion(data, 'S11', 2);
    await finish(setup({ data, model, state }).explainer);
    expect(data.explanations.map((row) => [row.id, row.state])).toEqual([
      ['P1.en.v1', 'out_of_date'],
      ['P1.en.v2', 'ai_checked'],
    ]);
    expect(data.explanations[1]?.based_on_json).toEqual(['S11.v2', 'S12.v1']);
  });

  it('throws away a draft whose statement changed while it was being written', async () => {
    const data = sampleData();
    const model = new FakeModel();
    const { state, explainer } = setup({ data, model });
    await explainer.advance();
    addVersion(data, 'S11', 2);
    await finish(setup({ data, model, state }).explainer);
    expect(data.explanations.map((row) => row.based_on_json[0])).toEqual(['S11.v2']);
    expect(state.batches[0]?.settled?.usd).toBeCloseTo(0.078);
  });

  it('waits when a source does not answer', async () => {
    const down = fakeReader({
      read: async () => {
        throw new ReferenceUnavailable('down');
      },
    });
    const model = new FakeModel();
    const { state, explainer } = setup({ model, options: { reader: down } });
    expect(await explainer.advance()).toBe(false);
    expect(model.batches).toEqual([]);
    expect(state.items).toHaveLength(1);
  });

  it('stops at the number of problems it may explain', async () => {
    const { data, explainer } = setup({ data: sampleData(4), options: { limit: 3 } });
    await finish(explainer);
    expect(data.explanations.map((row) => row.problem_id).sort()).toEqual(['P1', 'P2', 'P3']);
  });
});

describe('the spending cap', () => {
  it('sends only what is sure to fit, and finishes what it started first', async () => {
    const model = new FakeModel();
    const capUsd = 0.8;
    const { data, state, explainer } = setup({
      data: sampleData(9),
      model,
      options: { capUsd },
    });
    await explainer.advance();
    expect(model.batches[0]?.length).toBeGreaterThan(1);
    expect(model.batches[0]?.length).toBeLessThan(9);
    expect(spentInMonth(state.batches, NOW)).toBeLessThanOrEqual(capUsd);
    await explainer.advance();
    expect(model.ids[1]?.[0]).toContain('check');
    await finish(explainer);
    expect(spentInMonth(state.batches, NOW)).toBeLessThanOrEqual(capUsd);
    expect(data.explanations.length).toBeLessThan(9);
  });

  it('uses up the money of a round first, then the monthly cap', async () => {
    const texts = {
      id: 'batch_texts',
      submitted_at: '2026-12-01T00:00:00Z',
      reserved_usd: 14.3,
      round: 'texts' as const,
    };
    const state = emptyState();
    state.batches.push({
      ...texts,
      settled: { usd: 14.3, input_tokens: 1, output_tokens: 1, at: '2026-12-01T00:00:00Z' },
    });
    const { data, explainer } = setup({
      data: sampleData(9),
      state,
      options: { rounds: { formal: 'texts' } },
    });
    await explainer.advance();
    expect(state.batches[1]?.round).toBe('texts');
    expect(leftInRound(state.batches, 'texts')).toBeGreaterThanOrEqual(0);
    await finish(explainer);
    expect(leftInRound(state.batches, 'texts')).toBeGreaterThanOrEqual(0);
    expect(state.batches.at(-1)?.round).toBeUndefined();
    expect(data.explanations).toHaveLength(9);
  });

  it('pays for other fields from their own money only, and never from the monthly cap', async () => {
    const data = sampleData(3);
    putInWords(data, 'P1');
    putInWords(data, 'P2');
    const draft = goodDraft(1);
    const model = new FakeModel({
      'P1-draft-1': [
        answer(JSON.parse(JSON.stringify(draft).replaceAll('"formal"', '"question"'))),
      ],
    });
    const settled = { input_tokens: 1, output_tokens: 1, at: '2026-12-24T00:00:00Z' };
    const spent = (usd: number) => ({
      id: 'batch_old',
      submitted_at: '2026-12-24T00:00:00Z',
      reserved_usd: usd,
      settled: { ...settled, usd },
      round: 'field-texts' as const,
    });
    const options = { rounds: { words: 'field-texts' as const }, wellKnown: ['P1', 'P2'] };

    // Enough for one request at a time, so P2 has to wait until P1 is done.
    const state = emptyState();
    state.batches.push(spent(22.7));
    await finish(setup({ data, state, model, options }).explainer);
    expect(data.explanations.map((row) => row.problem_id).sort()).toEqual(['P1', 'P3']);
    expect(data.explanations.find((row) => row.problem_id === 'P1')?.prompt_version).toBe(
      PROMPTS.words.version,
    );
    const words = model.batches.flat().filter(({ id }) => !id.startsWith('P3'));
    expect(words[0]?.system).toBe(PROMPTS.words.draft);
    expect(leftInRound(state.batches, 'field-texts')).toBeGreaterThanOrEqual(0);

    state.batches.push(spent(1));
    const before = model.batches.length;
    await finish(setup({ data, state, model, options }).explainer);
    expect(model.batches).toHaveLength(before);
    expect(state.items.map((item) => item.problem_id)).toEqual(['P2']);
  });

  it('pays for the long list only from its own money', async () => {
    const data = sampleData(2);
    const model = new FakeModel({});
    const options = {
      rounds: { formal: 'texts' as const, more: 'more-texts' as const },
      wellKnown: ['P1', 'P2'],
      more: new Set(['P2']),
    };
    const state = emptyState();
    await finish(setup({ data, state, model, options }).explainer);
    expect(data.explanations.map((row) => row.problem_id).sort()).toEqual(['P1', 'P2']);
    const roundsOf = (id: string) =>
      state.batches
        .filter((_, index) => model.batches[index]?.some((request) => request.id.startsWith(id)))
        .map((batch) => batch.round);
    expect(new Set(roundsOf('P1'))).toEqual(new Set(['texts']));
    expect(new Set(roundsOf('P2'))).toEqual(new Set(['more-texts']));

    // With its money gone, the next one waits, although the month has money left.
    const poor = emptyState();
    poor.batches.push({
      id: 'batch_old',
      submitted_at: '2026-12-24T00:00:00Z',
      reserved_usd: 346,
      settled: { input_tokens: 1, output_tokens: 1, at: '2026-12-24T00:00:00Z', usd: 346 },
      key: 'extra',
      round: 'more-texts',
    });
    const other = setup({ data: sampleData(2), state: poor, model, options });
    await finish(other.explainer);
    expect(poor.items.map((item) => item.problem_id)).toEqual(['P2']);
  });

  it('states a posed problem in our own words, and sends back a copy of its list', async () => {
    const data = sampleData(2);
    pose(data, 'P1');
    pose(data, 'P2');
    const brief =
      'THE PROBLEM\nDecide whether each of the many curves that a list like this one names has got more points than its neighbor has.';
    const exact = (text: string) => {
      const draft = {
        ...goodDraft(),
        exact_statement: [{ text, cites: ['question'] }],
      };
      return answer(JSON.parse(JSON.stringify(draft).replaceAll('"formal"', '"question"')));
    };
    const own =
      'Let $E$ be an elliptic curve over $\\mathbb{Q}$ and let $r$ be its rank. Is $r$ the order of vanishing of $L(E, s)$ at $s = 1$ for every $E$?';
    const model = new FakeModel({
      'P1-draft-1': [exact(brief.slice(12))],
      'P1-draft-2': [exact(own)],
    });
    const { state, explainer } = setup({
      data,
      model,
      options: {
        rounds: { posed: 'posed-texts' },
        posed: ['P1'],
        reader: { ...fakeReader(), readBrief: async () => brief },
      },
    });
    await finish(explainer);
    // The copy is caught before a check is paid for. P2 was not asked for.
    expect(model.ids).toEqual([['P1-draft-1'], ['P1-draft-2'], ['P1-check-2']]);
    const [first, second] = model.batches.map(([request]) => request);
    expect(first).toMatchObject({ stage: 'posed-draft', system: PROMPTS.posed.draft });
    expect(first?.user).toContain(brief);
    expect(second?.user).toContain('The draft copies these words');
    expect(data.explanations.map((row) => row.body_json.exact_statement?.[0]?.text)).toEqual([own]);
    expect(state.batches.every(({ round }) => round === 'posed-texts')).toBe(true);
  });

  it('does not touch the monthly cap while a batch of the round is running', async () => {
    const { state, explainer } = setup({
      data: sampleData(200),
      options: { rounds: { formal: 'texts' } },
    });
    await explainer.advance();
    expect(state.items.some((item) => item.batch_id === null)).toBe(true);
    expect(spentInMonth(state.batches, NOW)).toBe(0);
  });

  it('starts again in the next month', async () => {
    const state = emptyState();
    state.batches.push({
      id: 'batch_old',
      submitted_at: '2026-11-30T23:00:00Z',
      reserved_usd: 10,
      settled: { usd: 10, input_tokens: 1, output_tokens: 1, at: '2026-12-01T00:00:00Z' },
    });
    const { data, explainer } = setup({ state });
    await finish(explainer);
    expect(data.explanations).toHaveLength(1);
  });

  it('notes the price before it sends anything', async () => {
    let before = '';
    const model = new FakeModel();
    const { saves, explainer } = setup({
      model: {
        collect: (id) => model.collect(id),
        submit: async (requests) => {
          before = saves.at(-1) ?? '';
          return model.submit(requests);
        },
      },
    });
    await explainer.advance();
    expect(JSON.parse(before).batches[0]).toMatchObject({ id: null, settled: null });
  });

  it('charges in full for a batch it lost track of, and nothing for one that was refused', async () => {
    const failing = (error: Error): BatchModel => ({
      submit: async () => {
        throw error;
      },
      collect: async () => null,
    });
    const lost = setup({ model: failing(new Error('connection lost')) });
    await expect(lost.explainer.advance()).rejects.toThrow('connection lost');
    await finish(setup({ data: lost.data, state: lost.state }).explainer);
    expect(lost.state.batches[0]?.settled?.usd).toBe(lost.state.batches[0]?.reserved_usd);
    expect(lost.data.explanations).toHaveLength(1);

    const refused = setup({ model: failing(new BatchRejected('bad key')) });
    await expect(refused.explainer.advance()).rejects.toThrow('bad key');
    expect(refused.state.batches).toEqual([]);
  });
});

describe('decisions by a person', () => {
  async function published() {
    const { data, state, explainer } = setup({});
    await finish(explainer);
    data.actors.push({ id: 'dan', name: 'Dan', kind: 'person', url: null, operator_id: null });
    return { data, state };
  }

  it('names the person who read a text', async () => {
    const { data } = await published();
    expect(() => markReviewed(data, 'P1.en.v1', 'nobody')).toThrow('not a person');
    markReviewed(data, 'P1.en.v1', 'dan');
    expect(data.explanations[0]).toMatchObject({ state: 'human_reviewed', reviewer_id: 'dan' });
  });

  it('replaces a text that someone wants rewritten', async () => {
    const { data, state } = await published();
    rewrite(data, 'P1.en.v1');
    expect(() => rewrite(data, 'P1.en.v1')).toThrow('cannot be rewritten');
    await finish(setup({ data, state }).explainer);
    expect(data.explanations.at(-1)).toMatchObject({ id: 'P1.en.v2', state: 'ai_checked' });
  });

  it('keeps the old text when its rewrite fails, unless the statement changed', async () => {
    const refused = () => {
      const always = [1, 2, 3].map((n) => [`P1-check-${n}`, [issue('overclaim')]]);
      return new FakeModel(Object.fromEntries(always));
    };
    const { data, state } = await published();
    rewrite(data, 'P1.en.v1');
    await finish(setup({ data, state, model: refused() }).explainer);
    expect(data.explanations.map((row) => row.state)).toEqual(['ai_checked']);

    addVersion(data, 'S11', 2);
    await finish(setup({ data, state, model: refused() }).explainer);
    expect(data.explanations.map((row) => row.state)).toEqual(['out_of_date']);
  });

  it('keeps a withdrawn text off the page', async () => {
    const { data, state } = await published();
    expect(withdraw(data, 'P1.en.v1')).toEqual(['P1.en.v1']);
    await finish(setup({ data, state }).explainer);
    expect(data.explanations.map((row) => row.state)).toEqual(['withdrawn']);
  });
});
