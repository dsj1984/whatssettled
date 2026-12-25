import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'track.json',
  url: 'https://api.genome.ucsc.edu/getData/track?genome=hg38&track=vistaEnhancersBb',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/track.json'), 'utf8'),
  context: {},
};

function factsOf(id: string) {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The word is a list of places in the embryo, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('says yes when the DNA switched a gene on anywhere, and where', () => {
  expect(factsOf('hs72')).toMatchObject({
    page: {
      key: 'enhancer:hs72',
      title: 'Does the DNA stretch hs72 switch genes on?',
      subfields: ['own:gene-regulation'],
    },
    positions: [{ value: 'confirmed', original_word: 'Limb' }],
  });
});

it('says "not found" when it did so nowhere, since one test cannot refute it', () => {
  expect(factsOf('hs677').positions).toMatchObject([
    { value: 'not_replicated', original_word: 'Negative' },
  ]);
});

it('refuses an answer that is cut short, or that says both yes and no', () => {
  const short = item.body.replace(/"itemsReturned": \d+/, '"itemsReturned": 3989');
  expect(() => adapter.parse({ ...item, body: short })).toThrow('of 3989');
  const both = item.body.replace('"Limb"', '"Limb, Negative"');
  expect(() => adapter.parse({ ...item, body: both })).toThrow('both yes and no');
});
