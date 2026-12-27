import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { ExtraReading } from '../extra-reading.ts';
import type { BatchModel, ModelReply, ModelRequest } from '../model.ts';
import type { Key } from '../money.ts';
import { ReferenceUnavailable } from '../references.ts';
import { ARTICLE, fakeReader, goodDraft, putInWords, sampleData } from '../testing.ts';
import { emptyOutcomeState } from './state.ts';
import { OutcomeWriter } from './writer.ts';

const TEXT = `The question is old. ${'It has a long history. '.repeat(400)}In 1998 Ann Lee showed that heat caused the change.`;
const reply = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.02,
});
const draft = (quote = 'heat caused the change') =>
  reply({
    answered: true,
    answer: [{ text: 'Heat caused the change. Ann Lee showed it in 1998.', cites: ['wikipedia'] }],
    quotes: [{ entry: 'wikipedia', quote }],
  });
const FINE = reply({ issues: [] });
const WRONG = reply({ issues: [{ type: 'wrong_answer', reason: 'It was cold.' }] });

class FakeModel implements BatchModel {
  readonly sent: { request: ModelRequest; key: Key }[][] = [];
  readonly #script: Record<string, ModelReply>;

  constructor(script: Record<string, ModelReply>) {
    this.#script = script;
  }

  async submit(requests: readonly ModelRequest[], key: Key): Promise<string> {
    this.sent.push(requests.map((request) => ({ request, key })));
    return `batch_${this.sent.length}`;
  }

  async collect(batchId: string): Promise<ReadonlyMap<string, ModelReply>> {
    const batch = this.sent[Number(batchId.slice(6)) - 1] ?? [];
    return new Map(
      batch.flatMap(({ request: { id } }) => {
        const found = this.#script[id];
        return found ? [[id, found] as const] : [];
      }),
    );
  }

  request(id: string): string {
    return this.sent.flat().find(({ request }) => request.id === id)?.request.user ?? '';
  }
}

/** Settled problems with an explanation. */
function settled(problems = 1, rule = 'E22'): Dataset {
  const data = sampleData(problems);
  for (const { id } of data.problems) {
    putInWords(data, id);
    data.explanations.push({
      id: `${id}.en.v1`,
      problem_id: id,
      language: 'en',
      version: 1,
      body_json: goodDraft(),
      citations_json: [],
      based_on_json: [],
      state: 'ai_checked',
      model: null,
      prompt_version: null,
      reviewer_id: null,
      created_at: '2026-12-26T00:00:00Z',
    });
  }
  for (const { id } of data.statements) {
    data.statement_status.push({
      statement_id: id,
      headline_rule: rule,
    } as Dataset['statement_status'][number]);
  }
  return data;
}

function setup(
  data: Dataset,
  script: Record<string, ModelReply>,
  read = async () => ({ ...ARTICLE, text: TEXT }),
) {
  const state = emptyOutcomeState();
  const model = new FakeModel(script);
  const make = () =>
    new OutcomeWriter({
      data,
      state,
      model,
      extra: new ExtraReading([], data),
      reader: fakeReader({ read }),
      save: async () => {},
      now: () => new Date('2026-12-27T12:00:00Z'),
    });
  const finish = async () => {
    const writer = make();
    for (let turns = 0; await writer.advance(); turns += 1) {
      if (turns > 20) throw new Error('The run does not come to an end');
    }
  };
  return { state, model, make, finish };
}

describe('answers to settled questions', () => {
  it('publishes an answer that passes the check, on the extra key', async () => {
    const data = settled();
    const { model, state, finish } = setup(data, {
      'P1-outcome-1': draft(),
      'P1-outcome-check-1': FINE,
    });
    await finish();
    expect(data.outcomes).toMatchObject([
      {
        problem_id: 'P1',
        explanation_id: 'P1.en.v1',
        state: 'ai_checked',
        citations_json: [{ id: 'wikipedia' }],
      },
    ]);
    expect(state.items).toEqual([]);
    expect(model.sent.flat().map(({ key }) => key)).toEqual(['extra', 'extra']);
  });

  it('shows the checker the text around the quote, and not the whole article', async () => {
    const { model, finish } = setup(settled(), {
      'P1-outcome-1': draft(),
      'P1-outcome-check-1': FINE,
    });
    await finish();
    expect(model.request('P1-outcome-1')).toContain(TEXT);
    const check = model.request('P1-outcome-check-1');
    expect(check).toContain('In 1998 Ann Lee showed');
    expect(check).toContain('The question is old.');
    expect(check).not.toContain(TEXT);
  });

  it('sends back a quote that the text does not hold, without paying for a check', async () => {
    const data = settled();
    const { model, finish } = setup(data, {
      'P1-outcome-1': draft('cold caused the change'),
      'P1-outcome-2': draft(),
      'P1-outcome-check-2': FINE,
    });
    await finish();
    expect(model.request('P1-outcome-check-1')).toBe('');
    expect(model.request('P1-outcome-2')).toContain('does not stand in "wikipedia"');
    expect(data.outcomes).toHaveLength(1);
  });

  it('gives up after three drafts, or when the texts give no answer', async () => {
    const data = settled(2);
    const { state, make, finish } = setup(data, {
      'P1-outcome-1': draft(),
      'P1-outcome-check-1': WRONG,
      'P1-outcome-2': draft(),
      'P1-outcome-check-2': WRONG,
      'P1-outcome-3': draft(),
      'P1-outcome-check-3': WRONG,
      'P2-outcome-1': reply({ answered: false, answer: [], quotes: [] }),
    });
    await finish();
    expect(data.outcomes).toEqual([]);
    expect(state.dropped.map(({ problem_id }) => problem_id).sort()).toEqual(['P1', 'P2']);
    expect(make().candidates()).toEqual([]);
  });

  it('leaves out open problems and those without an explanation', () => {
    expect(setup(settled(1, 'E25'), {}).make().candidates()).toEqual([]);
    const partly = settled();
    Object.assign(partly.statement_status[0] ?? {}, { headline_rule: 'E25' });
    expect(setup(partly, {}).make().candidates()).toEqual([]);
    const bare = settled();
    bare.explanations = [];
    expect(setup(bare, {}).make().candidates()).toEqual([]);
  });

  it('writes a new answer when the explanation is replaced, and none after a withdrawal', async () => {
    const data = settled();
    const { make, finish } = setup(data, { 'P1-outcome-1': draft(), 'P1-outcome-check-1': FINE });
    await finish();
    expect(make().candidates()).toEqual([]);
    const [first] = data.explanations;
    if (!first) throw new Error('There is no explanation');
    data.explanations.push({ ...first, id: 'P1.en.v2', version: 2 });
    expect(make().candidates()).toEqual(['P1']);
    const [row] = data.outcomes;
    if (row) row.state = 'withdrawn';
    expect(make().candidates()).toEqual([]);
  });

  it('waits for a source that does not answer', async () => {
    const data = settled();
    const { model, state, finish } = setup(data, {}, async () => {
      throw new ReferenceUnavailable('Could not read it');
    });
    await finish();
    expect(model.sent).toEqual([]);
    expect(state.items).toHaveLength(1);
  });
});
