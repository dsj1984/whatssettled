import { stands } from '@whatssettled/core/quotes';
import { describe, expect, it } from 'vitest';
import type { BatchModel, ModelReply } from '../model.ts';
import { sampleData, WIKIPEDIA_URL } from '../testing.ts';
import { evidenceOf } from './evidence.ts';
import { toYearRequest, YearFinder, type YearRequest, type YearWork } from './finder.ts';
import { emptyYearState } from './state.ts';

const ARTICLE = 'The conjecture was posed in 1965. It was proved by Ada Berg in 1994.[3]';
const QUOTE = 'It was proved by Ada Berg in 1994.';
const PAGE = 'https://example.org/history';

const reply = (json: unknown, more: Partial<ModelReply> = {}): ModelReply => ({
  json,
  reason: null,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.02,
  ...more,
});
const year = (
  basis: string,
  quotes: { url: string; quote: string }[],
  best: number | null = 1994,
) => reply({ best, earliest: best, latest: best, basis, quotes, note: '' });
const MEMORY = year('memory', []);
const NO_REPLY = reply(null, { reason: 'stopped with pause_turn' });

function setup(script: Record<string, ModelReply[]>, more: Partial<YearWork> = {}) {
  const sent: YearRequest[][] = [];
  const batches: ReadonlyMap<string, ModelReply>[] = [];
  const model: BatchModel<YearRequest> = {
    async submit(requests) {
      sent.push([...requests]);
      batches.push(new Map(requests.map(({ id }) => [id, script[id]?.shift() ?? MEMORY])));
      return `batch-${batches.length}`;
    },
    collect: async (id) => batches[Number(id.split('-')[1]) - 1] ?? null,
  };
  const state = emptyYearState();
  const finder = new YearFinder({
    data: sampleData(3),
    state,
    model,
    reader: {
      read: async (url) =>
        url === WIKIPEDIA_URL
          ? { origin: 'wikipedia', title: 'Wikipedia', url, revision: '1', text: ARTICLE }
          : null,
      readSourceFile: async () => '/-- Solved in 1994. -/',
    },
    readPage: async () => null,
    problems: ['P1'],
    blind: new Set(),
    save: async () => {},
    now: () => new Date('2026-12-29T03:00:00Z'),
    ...more,
  });
  const finish = async () => {
    while (await finder.advance());
  };
  return { state, sent, finish };
}

describe('YearFinder', () => {
  it('stops when a text we have states the year', async () => {
    const { state, sent, finish } = setup({
      'P1-years': [year('stated', [{ url: WIKIPEDIA_URL, quote: QUOTE }])],
    });
    await finish();
    expect(sent).toHaveLength(1);
    expect(state.results).toMatchObject([
      { problem_id: 'P1', failed: '', guesses: [{ best: 1994, evidence: 'stated' }] },
    ]);
  });

  it('searches when a quote is not in the text, and keeps both guesses', async () => {
    const { state, sent, finish } = setup(
      {
        'P1-years': [year('stated', [{ url: WIKIPEDIA_URL, quote: 'Proved in 1990.' }], 1990)],
        'P1-years-search': [
          {
            ...year('stated', [
              { url: PAGE, quote: 'Berg proved it in 1994' },
              { url: 'https://other.org', quote: 'settled in 1994' },
            ]),
            read: [{ url: PAGE, text: 'Then Berg proved it in 1994, at last.' }],
          },
        ],
      },
      { readPage: async () => 'A question settled in 1994.' },
    );
    await finish();
    expect(sent.map(([first]) => first?.stage)).toEqual(['years', 'years-search']);
    expect(state.results[0]?.guesses).toMatchObject([
      { best: 1990, evidence: 'unconfirmed' },
      { best: 1994, evidence: 'two_sources' },
    ]);
    expect(state.results[0]?.usd).toBeCloseTo(0.04);
  });

  it('does not tell the model a year that we know', async () => {
    const { sent, finish } = setup({}, { blind: new Set(['P1']) });
    await finish();
    const text = sent[0]?.[0]?.user ?? '';
    expect(text).toContain('Claim1');
    expect(text).not.toContain('Solved in 1994');
    expect(text).toContain(ARTICLE);
  });

  it('asks once more when no answer came, and then gives up', async () => {
    const { state, finish } = setup({ 'P1-years': [NO_REPLY, NO_REPLY] });
    await finish();
    expect(state.results).toMatchObject([{ guesses: [], failed: 'stopped with pause_turn' }]);
  });

  it('stops before its money is used up', async () => {
    const { state, finish } = setup({
      'P1-years': [reply(MEMORY.json, { usd: 39.95 })],
    });
    await finish();
    expect(state.items).toMatchObject([{ problem_id: 'P1', stage: 'years-search' }]);
  });

  it('reads for every question before it searches for one', async () => {
    const { sent, finish } = setup(
      { 'P1-years': [MEMORY], 'P2-years': [NO_REPLY] },
      { problems: ['P1', 'P2'] },
    );
    await finish();
    expect(sent.map((batch) => batch.map(({ id }) => id))).toEqual([
      ['P1-years', 'P2-years'],
      ['P2-years'],
      ['P1-years-search', 'P2-years-search'],
    ]);
  });

  it('refuses a problem that does not exist', () => {
    expect(() => setup({}, { problems: ['P9'] })).toThrow('There is no problem P9');
  });
});

describe('evidenceOf', () => {
  const quote = (url: string, text = QUOTE, confirmed = true) => ({ url, quote: text, confirmed });
  it.each([
    ['two_sources', 'stated', [quote(PAGE), quote(WIKIPEDIA_URL)]],
    ['stated', 'stated', [quote(PAGE), quote(`${PAGE}/more`)]],
    ['stated', 'stated', [quote(PAGE), quote('note:P1')]],
    ['stated', 'stated', [quote(PAGE), quote(WIKIPEDIA_URL, QUOTE, false)]],
    ['paper_date', 'paper_date', [quote(PAGE)]],
    ['hint', 'stated', [quote(PAGE, 'Berg proved it.')]],
    ['hint', 'hint', [quote(PAGE)]],
    ['unconfirmed', 'stated', [quote(PAGE, QUOTE, false)]],
    ['memory', 'memory', []],
  ] as const)('says %s for %s', (expected, basis, quotes) => {
    expect(evidenceOf({ best: 1994, basis }, [...quotes])).toBe(expected);
  });
});

it('finds a quote despite other dashes, spaces and footnotes', () => {
  expect(
    stands('proved  by “Ada Berg” … in 1994.', 'Was proved by "Ada Berg"[12] in\n1994 .'),
  ).toBe(true);
  expect(stands('a historical refutation', 'A his- torical refu-\ntation of 1689')).toBe(true);
  expect(stands('', ARTICLE)).toBe(false);
});

it('lets only the second request use the web, and never the closed sites', () => {
  const of = (stage: YearRequest['stage']) => toYearRequest({ id: 'x', stage, user: 'y' }).params;
  expect(of('years').tools).toBeUndefined();
  for (const tool of of('years-search').tools ?? []) {
    expect(tool).toMatchObject({
      blocked_domains: ['erdosproblems.com', 'whatssettled.com', 'grokipedia.com'],
    });
  }
});
