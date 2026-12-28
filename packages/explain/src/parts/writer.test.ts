import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import type { BatchModel, ModelReply, ModelRequest } from '../model.ts';
import { ReferenceUnavailable } from '../references.ts';
import { fakeReader, sampleData } from '../testing.ts';
import { emptyPartState } from './state.ts';
import { PartWriter } from './writer.ts';

type Sentences = Record<string, string>;
const reply = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.02,
});
const written = (texts: Sentences) =>
  reply({ parts: Object.entries(texts).map(([statement_id, text]) => ({ statement_id, text })) });
const wrong = (statement_id: string) => ({ statement_id, type: 'wrong_claim', reason: 'No.' });

const GOOD: Sentences = { S11: 'The count is finite.', S12: 'The count is below 10.' };

/** Writes `GOOD` and finds no fault, unless the script says otherwise. */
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
    const batch = this.sent[Number(batchId.slice(6)) - 1] ?? [];
    return new Map(
      batch.map(({ id, stage }) => [
        id,
        this.#script[id] ?? (stage === 'part' ? written(GOOD) : reply({ issues: [] })),
      ]),
    );
  }

  get ids(): string[] {
    return this.sent.flat().map(({ id }) => id);
  }
}

function unnamed(problems = 1): Dataset {
  const data = sampleData(problems);
  for (const row of data.problems) row.featured_rank = null;
  return data;
}

function setup(data: Dataset, script: Record<string, ModelReply> = {}, reader = fakeReader()) {
  const state = emptyPartState();
  const model = new FakeModel(script);
  const make = (limit?: number) =>
    new PartWriter({
      data,
      state,
      model,
      reader,
      save: async () => {},
      now: () => new Date('2026-12-28T20:00:00Z'),
      ...(limit === undefined ? {} : { limit }),
    });
  const finish = async (limit?: number) => {
    const writer = make(limit);
    for (let turns = 0; await writer.advance(); turns += 1) {
      if (turns > 20) throw new Error('The run does not come to an end');
    }
  };
  return { state, model, make, finish };
}

const textsOf = (data: Dataset) =>
  Object.fromEntries(data.part_sentences.map((row) => [row.statement_id, row.text]));

describe('sentences for the parts of a problem', () => {
  it('asks about the parts of a problem together, and publishes what passes the check', async () => {
    const data = unnamed();
    const { model, state, finish } = setup(data);
    await finish();
    expect(textsOf(data)).toEqual(GOOD);
    expect(model.ids).toEqual(['P1-S11-part-1', 'P1-S11-part-check-1']);
    expect(model.sent[0]?.[0]?.user).toContain('<file>\ndef Claim1 := True');
    expect(state.batches.map(({ round }) => round)).toEqual(['parts', 'parts']);
    expect(state.items).toEqual([]);
  });

  it('writes only the part again that failed', async () => {
    const data = unnamed();
    const { model, finish } = setup(data, {
      'P1-S11-part-check-1': reply({ issues: [wrong('S12')] }),
      'P1-S12-part-2': written({ S12: 'The count is below 9.' }),
    });
    await finish();
    expect(textsOf(data)).toEqual({ ...GOOD, S12: 'The count is below 9.' });
    expect(model.sent[2]?.[0]?.user).toContain('- S12: wrong_claim: No.');
    expect(model.sent[2]?.[0]?.user).not.toContain('<part id="S11">');
  });

  it('finds what code can see before it pays for a check', async () => {
    const data = unnamed();
    const { model, state, finish } = setup(data, {
      'P1-S11-part-1': written({ S11: 'This is still open.', S12: '' }),
      'P1-S11-part-2': written({ S11: 'One; two.' }),
      'P1-S11-part-3': written({}),
    });
    await finish();
    expect(data.part_sentences).toEqual([]);
    expect(model.ids).not.toContain('P1-S11-part-check-1');
    expect(state.dropped.map(({ statement_id }) => statement_id)).toEqual(['S12', 'S11']);
    // Neither is asked about again.
    await finish();
    expect(model.sent).toHaveLength(3);
  });

  it('gives up on a reply that stays away twice', async () => {
    const silence: ModelReply = { ...reply(null), reason: 'errored' };
    const { state, model, finish } = setup(unnamed(), { 'P1-S11-part-1': silence });
    await finish();
    expect(model.sent).toHaveLength(2);
    expect(state.dropped).toHaveLength(2);
  });

  it('leaves out pages that a person arranged, the part a page is about, and withdrawn ones', () => {
    const data = unnamed(4);
    const [, second, third] = data.problems;
    if (second) second.featured_rank = 1;
    if (third) third.title = 'Full formula';
    data.part_sentences.push({
      statement_id: 'S41',
      text: 'Wrong.',
      based_on_json: [],
      state: 'withdrawn',
      model: 'm',
      prompt_version: 'p',
      created_at: '2026-12-28T00:00:00Z',
    });
    const ids = [...setup(data).make().candidates()].map(([id, parts]) => [
      id,
      parts.map(({ statement }) => statement.id),
    ]);
    expect(ids.sort()).toEqual([
      ['P1', ['S11', 'S12']],
      ['P3', ['S31']],
      ['P4', ['S42']],
    ]);
  });

  it('begins no more problems than it may, and waits for a file that does not answer', async () => {
    const data = unnamed(3);
    const readSourceFile = async () => {
      throw new ReferenceUnavailable('GitHub did not answer');
    };
    const { model, state, finish } = setup(data, {}, fakeReader({ readSourceFile }));
    await finish(2);
    expect(model.sent).toEqual([]);
    expect(state.items).toHaveLength(2);
  });
});
