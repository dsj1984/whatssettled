import { describe, expect, it } from 'vitest';
import { type HttpClient, HttpError } from './http.ts';
import { fetchJsonApi, probeJsonApi } from './json-api.ts';
import type { RawItem } from './types.ts';

type Reply = unknown | Error;

function fake(replies: Reply[]): HttpClient & { urls: string[] } {
  const urls: string[] = [];
  return {
    urls,
    async get(url) {
      urls.push(url);
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return { status: 200, body: JSON.stringify(reply), etag: '"v1"' };
    },
  };
}
async function all(items: AsyncIterable<RawItem>): Promise<RawItem[]> {
  const list: RawItem[] = [];
  for await (const item of items) list.push(item);
  return list;
}
const base = { baseUrl: 'https://a.example', path: '/items', query: { sort: 'id' } };
const offset = {
  ...base,
  paging: {
    style: 'offset',
    itemsKey: 'items',
    totalKey: 'total',
    limitParam: 'limit',
    offsetParam: 'offset',
    pageSize: 2,
  },
} as const;
const cursor = {
  ...base,
  paging: { style: 'cursor', nextKey: 'next', cursorParam: 'cursor' },
} as const;

describe('fetchJsonApi', () => {
  it('counts pages while the source names a next one', async () => {
    const http = fake([{ data: [1], links: { next: 'https://b.example/?page=9' } }, { data: [2] }]);
    const paging = { style: 'page' as const, pageParam: 'page', nextAt: ['links', 'next'] };
    expect(await all(fetchJsonApi({ ...base, paging }, http))).toHaveLength(2);
    expect(http.urls).toEqual([
      'https://a.example/items?sort=id',
      'https://a.example/items?sort=id&page=2',
    ]);
  });

  it('walks an offset list by what was returned, not by what was asked for', async () => {
    const http = fake([
      { total: 3, items: [1] },
      { total: 3, items: [2, 3] },
    ]);
    expect(await all(fetchJsonApi(offset, http))).toHaveLength(2);
    expect(http.urls).toEqual([
      'https://a.example/items?sort=id&limit=2&offset=0',
      'https://a.example/items?sort=id&limit=2&offset=1',
    ]);
  });

  it('fails on an empty page before the end, which would look like lost records', async () => {
    const http = fake([
      { total: 3, items: [1, 2] },
      { total: 3, items: [] },
    ]);
    await expect(all(fetchJsonApi(offset, http))).rejects.toThrow('empty page at 2 of 3');
  });

  it('follows a cursor to the end', async () => {
    const http = fake([{ next: 'b' }, { next: null }]);
    expect(await all(fetchJsonApi(cursor, http))).toHaveLength(2);
    expect(http.urls[1]).toBe('https://a.example/items?sort=id&cursor=b');
  });

  it('starts again when the list moves, and returns no page twice', async () => {
    const moved = new HttpError(409, 'https://a.example/items');
    const http = fake([{ next: 'b' }, moved, { next: 'b' }, { next: null }]);
    expect(await all(fetchJsonApi(cursor, http))).toHaveLength(2);
    await expect(all(fetchJsonApi(cursor, fake([moved, moved, moved])))).rejects.toThrow('409');
  });

  it('has a cheap check only for a single document', async () => {
    expect(await probeJsonApi({ ...base, paging: { style: 'none' } }, fake([{}]))).toBe('"v1"');
    expect(await probeJsonApi(offset, fake([]))).toBeNull();
  });
});
