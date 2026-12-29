import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Explainer } from './advance.ts';
import { pickBest, readBestQuestions } from './best-questions.ts';
import { ExtraReading } from './extra-reading.ts';
import type { BatchModel, ModelRequest } from './model.ts';
import { PROMPTS } from './prompts.ts';
import { emptyState } from './state.ts';
import { ARTICLE, fakeReader, putInWords, sampleData } from './testing.ts';

const FILE = [
  { id: 'P1', exact: true, read: [] },
  { id: 'P2', exact: false, read: [] },
  { id: 'P3', exact: true, read: [] },
];

describe('pickBest', () => {
  it('takes the next ones, or those named, and turns down others', () => {
    const state = emptyState();
    const data = { explanations: [{ problem_id: 'P1' }] } as never;
    expect([...pickBest(FILE, '1', data, state).start]).toEqual(['P2']);
    const drop = (problem_id: string, prompt_version: string) =>
      state.dropped.push({
        problem_id,
        prompt_version,
        based_on: [],
        at: '2026-12-27T00:00:00Z',
        reasons: [],
        usd: 0,
      });
    drop('P2', 'fields-1');
    drop('P3', 'fields-1');
    expect([...pickBest(FILE, '9', data, state).start]).toEqual(['P3']);
    drop('P3', 'fields-exact-1');
    expect([...pickBest(FILE, '9', data, state).start]).toEqual([]);
    expect([...pickBest(FILE, '0', data, state).start]).toEqual([]);
    expect([...pickBest(FILE, 'P3, P2', data, state).start]).toEqual(['P3', 'P2']);
    expect(() => pickBest(FILE, 'P9', data, state)).toThrow('Not on the list: P9');
  });
});

it('has a list that names each problem once', async () => {
  const root = path.resolve(import.meta.dirname, '../../..');
  const file = await readBestQuestions(path.join(root, 'curation/best-questions.yaml'));
  expect(new Set(file.map(({ id }) => id)).size).toBe(file.length);
});

it.each([
  ['nothing', null],
  ['a list of meanings', 'Rosser theorem may refer to: a theorem on primes, or one on logic.'],
])('does not pay for a theorem of which it can read only %s', async (_, article) => {
  const data = sampleData(1);
  putInWords(data, 'P1');
  for (const row of data.statement_versions) row.body = null;
  const state = emptyState();
  const explainer = new Explainer({
    data,
    state,
    model: { submit: async () => 'batch_1', collect: async () => null },
    extra: new ExtraReading([], data),
    reader: fakeReader({ read: async () => (article ? { ...ARTICLE, text: article } : null) }),
    best: pickBest(FILE, '1', data, state),
    rounds: { best: 'best-questions' },
    save: async () => {},
  });
  await explainer.advance();
  expect(state.batches).toEqual([]);
  expect(state.dropped[0]?.reasons[0]).toContain('nothing to read');
});

it('asks for the full statement only where the page lacks it, and pays from its own money', async () => {
  const data = sampleData(3);
  putInWords(data, 'P1');
  putInWords(data, 'P2');
  // A question that somebody asks elsewhere, of which we hold only the title.
  const ids = new Set(
    data.statements.filter((row) => row.problem_id === 'P1').map((row) => row.id),
  );
  for (const row of data.statement_versions) if (ids.has(row.statement_id)) row.body = null;
  for (const row of data.source_records) {
    if (ids.has(row.native_id)) row.url = 'https://mathoverflow.net/questions/12/curves';
  }
  const requests: ModelRequest[] = [];
  const model: BatchModel = {
    submit: async (batch) => {
      requests.push(...batch);
      return `batch_${requests.length}`;
    },
    collect: async () => null,
  };
  const read: string[] = [];
  const state = emptyState();
  const explainer = new Explainer({
    data,
    state,
    model,
    extra: new ExtraReading([], data),
    reader: {
      ...fakeReader({
        readAsked: async (id) => `Question ${id} about curves`,
        linksIn: async () => ['https://arxiv.org/abs/2007.03528'],
      }),
      read: async (url) => {
        read.push(url);
        return null;
      },
    },
    best: pickBest(FILE, '3', data, state),
    rounds: { best: 'best-questions' },
    save: async () => {},
  });
  await explainer.advance();
  const sent = Object.fromEntries(requests.map((each) => [each.id.split('-')[0], each]));
  expect(sent.P1).toMatchObject({ stage: 'posed-draft', system: PROMPTS['words-exact'].draft });
  expect(sent.P1?.user).toContain('Question 12 about curves');
  expect(read).toContain('https://arxiv.org/abs/2007.03528');
  expect(sent.P2).toMatchObject({ stage: 'draft', system: PROMPTS.words.draft });
  expect(sent.P3).toMatchObject({ stage: 'posed-draft', system: PROMPTS['formal-exact'].draft });
  expect(state.batches.map(({ round }) => round)).toEqual(['best-questions']);
});
