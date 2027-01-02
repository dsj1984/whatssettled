import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Some stocks of 2026, as they were on 2027-01-02.
const item = {
  name: 'stocks.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/stocks.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

/** What a fetch asks for, with an answer for each address. */
async function fetchWith(answer: (url: string) => string) {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    return { status: 200, body: answer(url), etag: null };
  };
  const items = [];
  const context = { http: { get }, repoRoot: '', known: () => [], asked: () => [] };
  for await (const each of adapter.fetch(context)) items.push(each);
  return { asked, items };
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Above trigger"', '"Somewhere"') },
});

it('asks about each stock in its sea', () => {
  expect(factsOf('her-27-1-24a514a').page?.title).toBe(
    'Is the stock of herring large enough (the Northeast Atlantic and Arctic Ocean)?',
  );
  expect(factsOf('ele-2737-nea').page?.title).toBe(
    'Is the stock of European eel large enough (throughout its natural range)?',
  );
});

it('joins the parts of a stock that were looked at one by one', () => {
  // The whole stock has no mark, and its three parts are below theirs.
  expect(factsOf('cod-27-46a7d20').positions).toMatchObject([{ value: 'refuted' }]);
  expect(factsOf('nep-fu-13').positions).toMatchObject([{ value: 'mixed' }]);
});

it('takes the newest assessment of each stock', async () => {
  const year = new Date().getUTCFullYear();
  const stock = (key: number, label: string, purpose = 'Advice') =>
    `<StocksList><AssessmentKey>${key}</AssessmentKey><StockKeyLabel>${label}</StockKeyLabel><Purpose>${purpose}</Purpose><StockDescription>Cod (Gadus morhua) in a sea</StockDescription><AssessmentYear>${year}</AssessmentYear></StocksList>`;
  const { asked, items } = await fetchWith((url) => {
    if (url.endsWith(`year=${year}`)) return stock(1, 'a') + stock(2, 'b', 'Benchmark');
    if (url.includes('year=')) return stock(3, 'a') + stock(4, 'c');
    return '<StandardGraphStockStatus><lineDescription>Precautionary approach</lineDescription><stockSizeStatus>Above</stockSizeStatus></StandardGraphStockStatus>';
  });
  expect(asked.slice(3).map((url) => url.split('=')[1])).toEqual(['1', '4']);
  const [first] = items;
  if (!first) throw new Error('No item');
  expect(readItem(adapter, first).map(({ fields }) => fields.sizes)).toEqual([
    ['large'],
    ['large'],
  ]);
});
