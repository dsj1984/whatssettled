import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter as iris } from '../epa-iris/index.ts';
import { adapter } from './index.ts';

const read = (folder: string) => ({
  name: 'substances.json',
  url: 'https://example.org/substances.json',
  body: readFileSync(path.join(import.meta.dirname, folder, 'results/substances.json'), 'utf8'),
  context: {},
});
const item = read('.');

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('Known to be', 'Said to be') },
  complete: true,
});

const pagesOf = (source: typeof adapter, from: typeof item) =>
  new Map(
    readItem(source, from).map((record) => {
      const { page, positions } = emitFacts(source, record);
      return [page?.key, { title: page?.title, value: positions[0]?.value }];
    }),
  );
const ours = pagesOf(adapter, item);

it('tells what is known from what is reasonable to expect', () => {
  expect(ours.get('carcinogen:71-43-2')?.value).toBe('confirmed');
  expect(ours.get('carcinogen:75-07-0')?.value).toBe('candidate');
});

it('shares a page with the EPA, and asks the same question there', () => {
  const theirs = pagesOf(iris, read('../epa-iris'));
  const shared = [...ours].filter(([key]) => theirs.has(key));
  expect(shared.length).toBeGreaterThan(50);
  for (const [key, { title }] of shared) expect(theirs.get(key)?.title).toBe(title);
});
