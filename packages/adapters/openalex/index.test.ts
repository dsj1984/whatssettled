import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'works-0.json',
  url: 'https://api.openalex.org/works',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/works.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

describe('openalex', () => {
  it('keeps each subject once, the best first, without the scores that move', () => {
    const work = readItem(adapter, item).find((each) => each.native_id === 'W2114476056');
    expect(work?.fields.subjects).toMatchObject([
      { subfield: '3312' },
      { subfield: '3304' },
      { subfield: '3320' },
    ]);
    expect(JSON.stringify(work)).not.toContain('score');
  });

  it('knows a paper by the number it had before two entries were joined', () => {
    const page = JSON.parse(item.body);
    const [work] = page.results;
    const merged_ids = [{ id: 'https://openalex.org/W1', merge_into_id: work.id }];
    const body = JSON.stringify({ meta: { merged_ids }, results: [work] });
    const [now, old] = readItem(adapter, { ...item, body });
    expect(old).toMatchObject({ native_id: 'W1', url: work.id, fields: now?.fields });
  });

  it('asks about a hundred papers at a time, and only about those we list', async () => {
    const asked: URL[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(new URL(url));
        return { status: 200, body: '{"results":[]}', etag: null };
      },
    };
    const known = (scheme: string) =>
      scheme === 'openalex' ? Array.from({ length: 101 }, (_, i) => `W${i}`) : [];
    for await (const _ of adapter.fetch({ http, repoRoot: '', known, asked: () => [] }));
    const lists = asked.map((url) => url.searchParams.get('filter')?.split('|').length);
    expect(lists).toEqual([100, 1]);
  });
});
