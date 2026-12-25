import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'breuer-2019.csv',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/minimal-cell/genes/breuer-2019.csv',
  body: readFileSync(path.join(import.meta.dirname, 'genes/breuer-2019.csv'), 'utf8'),
  context: {},
};

function factsOf(id: string) {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Quasiessential', 'Useful') },
  complete: true,
});

it('asks what a gene of unclear function does, and says whether the cell needs it', () => {
  expect(factsOf('0033')).toMatchObject({
    page: {
      key: 'minimal-cell:0033',
      title: 'What does gene 0033 do in the minimal cell?',
      subfields: ['own:biological-design'],
    },
    positions: [{ value: 'stated_open', original_word: 'Unclear' }],
  });
});

it('refuses a gene whose function is known', () => {
  const body = item.body.replace('Uncharacterized', 'Known');
  expect(() => adapter.parse({ ...item, body })).toThrow('Uncharacterized');
});
