import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'list');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/particle-measurements/list/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says what is measured and how far apart the results are', () => {
  const record = records.find(({ native_id }) => native_id === 's010m');
  if (!record) throw new Error('The mass of the kaon is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'particle-measurement:s010m',
      title: 'Do experiments agree on the mass of the particle K⁺?',
      subfields: ['3106'],
    },
    positions: [{ value: 'mixed', original_word: 'Error includes scale factor of 2.8' }],
  });
});

it('links the page of the quantity', () => {
  const urls = records.map(({ url }) => url);
  expect(urls).toContain('https://pdglive.lbl.gov/DataBlock.action?node=B130M%2B');
  expect(urls).toContain('https://pdglive.lbl.gov/DataBlock.action?node=B043M-');
});

it('asks nothing twice, and shows an average that lies between the results', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  const first = (text: unknown) => Number.parseFloat(String(text).replace('−', '-'));
  for (const { native_id, fields } of records.filter(({ fields }) => fields.lowest)) {
    expect(first(fields.lowest), native_id).toBeLessThanOrEqual(first(fields.average));
    expect(first(fields.highest), native_id).toBeGreaterThanOrEqual(first(fields.average));
  }
});
