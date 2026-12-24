import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, HttpError, type RawItem, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const saved = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'fixtures/periods.json'), 'utf8'),
);
const { places, ...real } = saved;
const item: RawItem = {
  name: 'period-0',
  url: 'https://chronontology.dainst.org/data/period',
  body: JSON.stringify(real),
  context: { places: JSON.stringify(places) },
};

// It has dates and no status words.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

/** Answers as the site does, which breaks off in the middle of a long page. */
async function fetchFrom(answers: (url: string) => string): Promise<RawItem[]> {
  const items: RawItem[] = [];
  const http = {
    get: (url: string) => Promise.resolve({ status: 200, etag: null, body: answers(url) }),
  };
  const pages = adapter.fetch({ http, repoRoot: '', known: () => [], asked: () => [] } as never);
  for await (const page of pages) items.push(page);
  return items;
}

describe('chronontology', () => {
  const records = readItem(adapter, item);

  it('gives the dates as its own view, and opens no page', () => {
    const record = records.find(({ title }) => title === 'Iron IIA');
    if (!record) throw new Error('no record');
    const { page, positions } = emitFacts(adapter, record);
    expect(page).toMatchObject({ key: 'period:iron-iia:levant', opens: false });
    expect(positions[0]).toMatchObject({
      original_word: '1000 BC/900 BC to 925 BC/800 BC',
      said_by: null,
    });
  });

  it('leaves out entries without an English name, a known place or a last year', () => {
    const titles = records.map(({ title }) => title);
    expect(titles).toHaveLength(25);
    for (const name of ['Ghassulian', 'Polada', 'Islamic']) expect(titles).not.toContain(name);
  });

  it('reads the entries one at a time when a page breaks off, and names the places', async () => {
    const results = real.results.slice(0, 2);
    const items = await fetchFrom((url) => {
      const place = /doc\/(\d+)\.json$/.exec(url)?.[1];
      if (place) {
        const official = { title: `Republic of ${places[place]}`, language: 'eng' };
        return JSON.stringify({ names: [official, { title: places[place], language: 'eng' }] });
      }
      const query = new URL(url).searchParams;
      const from = Number(query.get('from') ?? 0);
      const size = Number(query.get('size'));
      const body = JSON.stringify({ results: results.slice(from, from + size), total: 2 });
      return size > 1 ? body.slice(0, -20) : body;
    });
    expect(items.flatMap((each) => readItem(adapter, each))).toEqual(records.slice(0, 2));
  });

  it('goes on when a place was removed from the gazetteer', async () => {
    const items = await fetchFrom((url) => {
      if (url.includes('/doc/')) throw new HttpError(404, url);
      return JSON.stringify({ results: real.results.slice(0, 1), total: 1 });
    });
    expect(items).toHaveLength(1);
    expect(items.flatMap((each) => readItem(adapter, each))).toEqual([]);
  });
});
