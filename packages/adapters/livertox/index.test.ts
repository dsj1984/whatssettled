import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter as fda } from '../fda-dilirank/index.ts';
import { adapter } from './index.ts';

const read = (folder: string) => ({
  name: 'drugs.json',
  url: 'https://example.org/drugs.json',
  body: readFileSync(path.join(import.meta.dirname, folder, 'results/drugs.json'), 'utf8'),
  context: {},
});
const item = read('.');

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"category": "A"', '"category": "Q"') },
  complete: true,
});

const pagesOf = (source: typeof adapter, from: typeof item) =>
  new Map(
    readItem(source, from).map((record) => {
      const { page, positions } = emitFacts(source, record);
      return [page?.key, { title: page?.title ?? '', said: positions[0] }];
    }),
  );
const ours = pagesOf(adapter, item);

it('tells a known cause, a possible one and a suspected one apart', () => {
  const said = (drug: string) => ours.get(`liver-harm:${drug}`)?.said?.value;
  expect(said('isoniazid')).toBe('confirmed');
  expect(said('ibuprofen')).toBe('confirmed');
  expect(said('aspirin')).toBe('confirmed');
  expect(said('kava')).toBe('confirmed');
  expect(said('cetirizine')).toBe('candidate');
  expect(said('loratadine')).toBe('stated_open');
});

it('says so where only high amounts do harm', () => {
  expect(ours.get('liver-harm:acetaminophen')?.said?.original_word).toBe(
    'well known cause in high amounts',
  );
});

it('shares a page with the FDA, and asks the same question there', () => {
  const theirs = pagesOf(fda, read('../fda-dilirank'));
  expect(theirs.size).toBeGreaterThan(900);
  for (const [key, { title }] of theirs) {
    expect(ours.get(key)?.title).toBe(title);
    expect(asksWhatToTake(title), title).toBe(false);
  }
});
