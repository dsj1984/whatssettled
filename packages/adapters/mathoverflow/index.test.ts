import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Real questions, without the fields that we do not read.
const body = readFileSync(path.join(import.meta.dirname, 'fixtures/page.json'), 'utf8');
const { items } = JSON.parse(body) as { items: { question_id: number; tags: string[] }[] };
const ids = items.map((each) => String(each.question_id));
const item = {
  name: 'page-01.json',
  url: 'https://api.stackexchange.com/2.3/search/advanced',
  body,
  context: { listed: ids.join(' ') },
};
const records = readItem(adapter, item);
const context = (get: (url: string) => object, asked: readonly string[]) => ({
  http: {
    get: async (url: string) => ({ status: 200, body: JSON.stringify(get(url)), etag: null }),
  },
  repoRoot: '',
  known: () => [],
  asked: () => asked,
});

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('credits who asked, and never copies the question', () => {
  for (const record of records) {
    const { page, statements, positions } = emitFacts(adapter, record);
    expect(page?.key).toBe(`mathoverflow:${record.native_id}`);
    expect(statements[0]?.body).toBeNull();
    expect(statements[0]?.context_json).toMatchObject({
      facts: [{ name: 'Asked by' }, { name: 'Asked' }, { name: 'Votes' }],
    });
    // Nobody has accepted an answer. That does not show that there is none.
    expect(positions).toEqual([]);
  }
});

it('leaves out questions that ask for opinions or for a list', () => {
  const soft = items.filter(({ tags }) => tags.includes('soft-question'));
  expect(soft.length).toBeGreaterThan(0);
  expect(records.map((each) => each.native_id)).not.toContain(String(soft[0]?.question_id));
});

it('leaves out questions that the site has closed', () => {
  const page = { items: [{ ...items[0], closed_date: 1_700_000_000 }], has_more: false };
  expect(readItem(adapter, { ...item, body: JSON.stringify(page) })).toEqual([]);
});

it('leaves out questions that no other source lists', () => {
  expect(readItem(adapter, { ...item, context: { listed: ids[0] ?? '' } })).toHaveLength(1);
});

it('keeps the step that the votes have reached, so that one more vote is no change', () => {
  const withVotes = (score: number) => {
    const page = { items: [{ ...items[0], score }], has_more: false };
    return readItem(adapter, { ...item, body: JSON.stringify(page) })[0]?.fields.votes;
  };
  expect([10, 24, 25, 50, 199, 1000].map(withVotes)).toEqual([10, 10, 25, 50, 100, 200]);
});

it('reads every page of each list, and stops rather than leave some out', async () => {
  const pages: string[] = [];
  const get = (last: number) => (url: string) => {
    const { pathname, searchParams } = new URL(url);
    const page = searchParams.get('page') ?? '';
    pages.push(`${pathname} ${searchParams.get('min')} ${page}`);
    return { items: [items[0]], has_more: Number(page) < last };
  };
  const [first = ''] = ids;
  const found = [];
  for await (const each of adapter.fetch(context(get(2), [first]))) found.push(each);
  expect(pages).toEqual([
    '/2.3/search/advanced 25 1',
    '/2.3/search/advanced 25 2',
    '/2.3/questions/unanswered 13 1',
    '/2.3/questions/unanswered 13 2',
    '/2.3/questions/unanswered 10 1',
    '/2.3/questions/unanswered 10 2',
  ]);
  expect(found[0]?.context).toEqual({ listed: first });
  await expect(async () => {
    for await (const _ of adapter.fetch(context(get(99), [first])));
  }).rejects.toThrow('More than 25 pages');
});
