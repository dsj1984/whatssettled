import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { ExtraReading } from '../extra-reading.ts';
import type { BatchModel, ModelReply, ModelRequest } from '../model.ts';
import { fakeReader, goodDraft, sampleData } from '../testing.ts';
import { emptyExactState } from './state.ts';
import { ExactWriter } from './writer.ts';

const reply = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.02,
});
const STATEMENT =
  'Let $E$ be an elliptic curve over the rational numbers, and let $N$ be the number of its ' +
  'rational points of infinite order that generate it. Then $N$ is finite, and $N \\le 10$ ' +
  'holds for every such curve $E$, whatever its conductor is.';
const statement = (text = STATEMENT, cites = ['formal']) =>
  reply({ exact_statement: [{ text, cites }] });
const wrong = reply({ issues: [{ type: 'wrong_statement', quote: '10', reason: 'It is 11.' }] });

class FakeModel implements BatchModel {
  readonly sent: ModelRequest[][] = [];
  readonly #script: Record<string, ModelReply>;

  constructor(script: Record<string, ModelReply>) {
    this.#script = script;
  }

  async submit(requests: readonly ModelRequest[]): Promise<string> {
    this.sent.push([...requests]);
    return `batch_${this.sent.length}`;
  }

  async collect(batchId: string): Promise<ReadonlyMap<string, ModelReply>> {
    return new Map(
      (this.sent[Number(batchId.slice(6)) - 1] ?? []).map(({ id, stage }) => [
        id,
        this.#script[id] ?? (stage === 'exact' ? statement() : reply({ issues: [] })),
      ]),
    );
  }

  get ids(): string[] {
    return this.sent.flat().map(({ id }) => id);
  }
}

/** One problem in Lean, with a text from before the prompts asked for the statement. */
function explained(): Dataset {
  const data = sampleData(1);
  data.explanations.push({
    id: 'P1.en.v1',
    problem_id: 'P1',
    language: 'en',
    version: 1,
    body_json: goodDraft(),
    citations_json: [{ id: 'formal', title: 'An older page', url: 'https://example.org/old' }],
    based_on_json: data.statement_versions
      .filter((row) => row.kind === 'formal')
      .map(({ id }) => id),
    state: 'ai_checked',
    model: 'claude-opus-5-6',
    prompt_version: 'mathematics-1',
    reviewer_id: null,
    created_at: '2026-12-26T00:00:00Z',
  });
  return data;
}

function setup(data: Dataset, script: Record<string, ModelReply> = {}) {
  const state = emptyExactState();
  const model = new FakeModel(script);
  const make = () =>
    new ExactWriter({
      data,
      state,
      model,
      extra: new ExtraReading([], data),
      reader: fakeReader(),
      save: async () => {},
      now: () => new Date('2026-12-29T20:00:00Z'),
    });
  const finish = async () => {
    const writer = make();
    for (let turns = 0; await writer.advance(); turns += 1) {
      if (turns > 20) throw new Error('The run does not come to an end');
    }
  };
  return { state, model, make, finish };
}

describe('the exact statement of a text that lacks one', () => {
  it('is added after a check, and leaves the rest and the version alone', async () => {
    const data = explained();
    const { model, state, finish } = setup(data);
    await finish();
    expect(model.ids).toEqual(['P1-en-v1-exact-1', 'P1-en-v1-exact-check-1']);
    expect(state.batches.map(({ round }) => round)).toEqual(['full-details', 'full-details']);
    expect(data.explanations).toHaveLength(1);
    const [row] = data.explanations;
    expect(row).toMatchObject({ version: 1, body_json: goodDraft() });
    // The same id already stands for another page.
    expect(row?.body_json.exact_statement).toEqual([{ text: STATEMENT, cites: ['exact-formal'] }]);
    expect(row?.citations_json.map(({ id }) => id)).toEqual(['formal', 'exact-formal']);
    await finish();
    expect(model.ids).toHaveLength(2);
  });

  it('is written again when it is wrong, and given up on after three drafts', async () => {
    const data = explained();
    const { model, state, finish } = setup(data, {
      'P1-en-v1-exact-check-1': wrong,
      'P1-en-v1-exact-2': statement('Too short.'),
      'P1-en-v1-exact-check-3': wrong,
    });
    await finish();
    expect(model.ids).toEqual([
      'P1-en-v1-exact-1',
      'P1-en-v1-exact-check-1',
      'P1-en-v1-exact-2',
      'P1-en-v1-exact-3',
      'P1-en-v1-exact-check-3',
    ]);
    expect(model.sent[2]?.[0]?.user).toContain('It is 11.');
    expect(state.dropped).toMatchObject([{ explanation_id: 'P1.en.v1' }]);
    expect(data.explanations[0]?.body_json.exact_statement).toBeUndefined();
    await finish();
    expect(model.ids).toHaveLength(5);
  });

  it('is not needed where a source has the question in words, or a person approved the text', () => {
    const inWords = explained();
    for (const row of inWords.statement_versions) row.context_json.in_words = 'Is it so?';
    expect(setup(inWords).make().candidates()).toEqual([]);
    const reviewed = explained();
    for (const row of reviewed.explanations) row.state = 'human_reviewed';
    expect(setup(reviewed).make().candidates()).toEqual([]);
  });
});
