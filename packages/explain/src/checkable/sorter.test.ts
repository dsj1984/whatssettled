import type { Dataset } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import type { BatchModel, ModelReply, ModelRequest } from '../model.ts';
import type { Key } from '../money.ts';
import { fakeReader, putInWords, sampleData } from '../testing.ts';
import { CheckableSorter } from './sorter.ts';
import { type CheckableState, emptyCheckableState } from './state.ts';

const answer = (json: unknown): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.004,
});
const POSSIBLE = answer({ possible: true });
const NOT_POSSIBLE = answer({ possible: false });
const verdict = (kind: string, object = '') => answer({ verdict: kind, object });
const EXAMPLE = verdict('example', 'A graph with ten points and no such coloring.');
const CALCULATION = verdict('calculation', 'Every coloring of a graph with ten points.');
const NOTHING: ModelReply = {
  json: null,
  reason: 'refusal',
  usage: { input_tokens: 0, output_tokens: 0 },
  usd: 0,
};

class FakeModel implements BatchModel {
  readonly sent: { request: ModelRequest; key: Key }[][] = [];
  readonly #script: Record<string, ModelReply[]>;

  constructor(script: Record<string, ModelReply[]>) {
    this.#script = script;
  }

  async submit(requests: readonly ModelRequest[], key: Key): Promise<string> {
    this.sent.push(requests.map((request) => ({ request, key })));
    return `batch_${this.sent.length}`;
  }

  async collect(batchId: string): Promise<ReadonlyMap<string, ModelReply>> {
    const batch = this.sent[Number(batchId.slice(6)) - 1] ?? [];
    return new Map(
      batch.map(({ request: { id } }) => [id, this.#script[id]?.shift() ?? NOTHING] as const),
    );
  }
}

/** Open problems that sources state in words. */
function openInWords(problems: number): Dataset {
  const data = sampleData(problems);
  for (const { id } of data.problems) putInWords(data, id);
  for (const { id } of data.statements) {
    data.statement_status.push({
      statement_id: id,
      headline_rule: 'H17',
    } as Dataset['statement_status'][number]);
  }
  return data;
}

function setup(
  data: Dataset,
  script: Record<string, ModelReply[]>,
  more: { state?: CheckableState; limit?: number } = {},
) {
  const { state = emptyCheckableState(), ...rest } = more;
  const model = new FakeModel(script);
  const sorter = new CheckableSorter({
    data,
    state,
    model,
    reader: fakeReader(),
    save: async () => {},
    now: () => new Date('2026-12-26T12:00:00Z'),
    ...rest,
  });
  const finish = async () => {
    for (let turns = 0; await sorter.advance(); turns += 1) {
      if (turns > 20) throw new Error('The run does not come to an end');
    }
  };
  return { data, state, model, sorter, finish };
}

describe('sorting problems that a computer could settle', () => {
  it('lists a problem when two careful readers agree', async () => {
    const { data, state, model, finish } = setup(openInWords(1), {
      'P1-screen': [POSSIBLE],
      'P1-judge': [EXAMPLE],
      'P1-judge-again': [EXAMPLE],
    });
    await finish();
    expect(data.computer_checks).toMatchObject([
      { problem_id: 'P1', kind: 'example', state: 'ai_checked', model: 'claude-opus-5-6' },
    ]);
    expect(state.items).toEqual([]);
    expect(model.sent.flat().map(({ key }) => key)).toEqual(['extra', 'extra', 'extra']);
    expect(model.sent[0]?.[0]?.request.settings?.model).toBe('claude-haiku-5-5');
  });

  it('claims the weaker kind when the two differ', async () => {
    const { data, finish } = setup(openInWords(1), {
      'P1-screen': [POSSIBLE],
      'P1-judge': [CALCULATION],
      'P1-judge-again': [EXAMPLE],
    });
    await finish();
    expect(data.computer_checks[0]).toMatchObject({
      kind: 'example',
      object: 'A graph with ten points and no such coloring.',
    });
  });

  it('turns a problem away when any reader says no', async () => {
    const { data, state, finish } = setup(openInWords(3), {
      'P1-screen': [NOT_POSSIBLE],
      'P2-screen': [POSSIBLE],
      'P2-judge': [verdict('neither')],
      'P3-screen': [POSSIBLE],
      'P3-judge': [EXAMPLE],
      'P3-judge-again': [verdict('unclear')],
    });
    await finish();
    expect(data.computer_checks).toEqual([]);
    expect(state.no.map(({ problem_id, by }) => `${problem_id} ${by}`).sort()).toEqual([
      'P1 screen',
      'P2 judge: neither',
      'P3 judge-again: unclear',
    ]);
  });

  it('asks once more when no answer came, and then gives up', async () => {
    const { state, model, finish } = setup(openInWords(2), {
      'P1-screen': [NOTHING, NOT_POSSIBLE],
      'P2-screen': [NOTHING, NOTHING],
    });
    await finish();
    expect(model.sent.map((batch) => batch.length)).toEqual([2, 2]);
    expect(state.no.map(({ by }) => by)).toEqual(['screen', 'screen: refusal']);
  });

  it('reads no problem twice, unless its statement changes', async () => {
    const { data, state, finish } = setup(openInWords(2), {
      'P1-screen': [NOT_POSSIBLE],
      'P2-screen': [POSSIBLE],
      'P2-judge': [EXAMPLE],
      'P2-judge-again': [EXAMPLE],
    });
    await finish();
    expect(setup(data, {}, { state }).sorter.candidates()).toEqual([]);
    for (const row of [...state.no, ...data.computer_checks]) {
      Object.assign(row, 'based_on' in row ? { based_on: ['S11.v0'] } : { based_on_json: ['x'] });
    }
    expect(setup(data, {}, { state }).sorter.candidates()).toEqual(['P1', 'P2']);
  });

  it('skips settled problems, other fields, Lean and lists of test cases', () => {
    const data = openInWords(5);
    const row = data.statement_status.filter(({ statement_id }) => statement_id.startsWith('S1'));
    for (const each of row) each.headline_rule = 'H4';
    const field = data.problem_fields.find(({ problem_id }) => problem_id === 'P2');
    if (field) field.field_id = 'physics';
    for (const version of data.statement_versions) {
      if (version.statement_id === 'S31') version.kind = 'formal';
      if (version.statement_id === 'S41') {
        const old = data.source_record_versions.find(
          ({ id }) => id === version.source_record_version_id,
        );
        if (!old) throw new Error('The sample has no such record');
        const id = old.id.replace('formal-conjectures', 'miplib');
        data.source_record_versions.push({ ...old, id });
        version.source_record_version_id = id;
      }
    }
    expect(setup(data, {}).sorter.candidates()).toEqual(['P5']);
  });

  it('takes no more than the limit', async () => {
    const { model, sorter } = setup(openInWords(3), {}, { limit: 2 });
    await sorter.advance();
    expect(model.sent[0]).toHaveLength(2);
  });
});
