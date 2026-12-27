import { describe, expect, it } from 'vitest';
import type { BatchModel, ModelReply } from '../model.ts';
import { sampleData } from '../testing.ts';
import { NewsFinder, type NewsRequest, type NewsWork, toNewsRequest } from './finder.ts';
import { emptyNewsState } from './state.ts';

const FOUND = {
  dated: '2026-03-14',
  text: 'A group in Oslo reports a proof. Nobody has checked it.',
  source_title: 'University of Oslo',
  source_url: 'https://example.org/proof',
};
const reply = (json: unknown, reason: string | null = null): ModelReply => ({
  json,
  reason,
  usage: { input_tokens: 1_000, output_tokens: 200 },
  usd: 0.05,
});
const news = (changes: Partial<typeof FOUND> = {}) => reply({ news: true, ...FOUND, ...changes });
const NOTHING = reply({ news: false });
const check = (verdict: string) => reply({ verdict, reason: 'It says so.' });
const NO_REPLY = reply(null, 'stopped with pause_turn');

function setup(script: Record<string, ModelReply[]>, more: Partial<NewsWork> = {}) {
  const sent: NewsRequest[] = [];
  const batches: ReadonlyMap<string, ModelReply>[] = [];
  const model: BatchModel<NewsRequest> = {
    async submit(requests) {
      sent.push(...requests);
      batches.push(new Map(requests.map(({ id }) => [id, script[id]?.shift() ?? NO_REPLY])));
      return `batch-${batches.length}`;
    },
    collect: async (id) => batches[Number(id.split('-')[1]) - 1] ?? null,
  };
  const state = emptyNewsState();
  const finder = new NewsFinder({
    data: sampleData(3),
    state,
    model,
    problems: ['P1'],
    since: '2026-01-01',
    save: async () => {},
    now: () => new Date('2026-12-27T20:00:00Z'),
    ...more,
  });
  const finish = async () => {
    while (await finder.advance());
  };
  return { state, sent, finder, finish };
}

describe('NewsFinder', () => {
  it('keeps news when the second reader confirms it, with what both cost', async () => {
    const { state, sent, finish } = setup({
      'P1-news': [news()],
      'P1-news-check': [check('confirmed')],
    });
    await finish();
    expect(state.results).toMatchObject([{ problem_id: 'P1', verdict: 'confirmed', found: FOUND }]);
    expect(state.results[0]?.usd).toBeCloseTo(0.1);
    expect(sent[1]?.user).toContain(FOUND.source_url);
  });

  it('prints the line as the second reader corrected it', async () => {
    const line = { ...FOUND, dated: '2026-03-02', source_url: 'https://example.org/paper' };
    const { state, finish } = setup({
      'P1-news': [news()],
      'P1-news-check': [reply({ verdict: 'confirmed', reason: 'The date was wrong.', line })],
    });
    await finish();
    expect(state.results).toMatchObject([{ verdict: 'confirmed', found: line }]);
  });

  it.each([
    ['wrong', 1],
    ['confirmed', 0],
    ['none', 0],
  ] as const)('asks again after older rules said %s: %i times', async (verdict, times) => {
    const { state, sent, finish } = setup({ 'P1-news': [NOTHING] });
    state.results.push({
      problem_id: 'P1',
      prompt_version: 'news-older',
      since: '2026-01-01',
      verdict,
      found: null,
      reason: '',
      usd: 0.1,
    });
    await finish();
    expect(sent).toHaveLength(times);
    expect(state.results).toHaveLength(1);
  });

  it.each([
    ['nothing was found', NOTHING],
    ['the news is older than the first day', news({ dated: '2025-12-31' })],
  ])('asks no second reader when %s', async (_, answer) => {
    const { state, sent, finish } = setup({ 'P1-news': [answer] });
    await finish();
    expect(state.results).toMatchObject([{ verdict: 'none', found: null }]);
    expect(sent).toHaveLength(1);
  });

  it('asks once more when no answer came, and then gives up', async () => {
    const { state, sent, finish } = setup({});
    await finish();
    expect(sent).toHaveLength(2);
    expect(state.results).toMatchObject([
      { verdict: 'failed', reason: 'stopped with pause_turn', usd: 0.1 },
    ]);
  });

  it('stops at the sum that was approved', async () => {
    const spent = {
      submitted_at: '2026-12-27T19:00:00Z',
      reserved_usd: 44.84,
      settled: { usd: 44.84 },
      key: 'extra',
      round: 'news-round',
    } as const;
    const { state, sent, finish } = setup(
      { 'P1-news': [NOTHING] },
      { problems: ['P1', 'P2', 'P3'], otherCharges: () => [spent] },
    );
    await finish();
    expect(sent).toHaveLength(1);
    expect(state.items).toHaveLength(2);
  });

  it('refuses a problem that does not exist', () => {
    expect(() => setup({}, { problems: ['P99'] })).toThrow('no problem P99');
  });
});

describe('toNewsRequest', () => {
  it('lets the first reader search and the second open pages', () => {
    const tools = (stage: NewsRequest['stage']) =>
      toNewsRequest({ id: 'P1', stage, user: 'u' }).params.tools;
    expect(tools('news')).toMatchObject([{ name: 'web_search', max_uses: 3 }]);
    expect(tools('news-check')).toMatchObject([
      { name: 'web_fetch', max_uses: 3 },
      { name: 'web_search', max_uses: 1 },
    ]);
  });
});
