import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'wurzel-hsu-2025.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/fusion-gain/results/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'results', name), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// A measured number is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('confirms the way that gave more energy than went in', () => {
  expect(factsOf('laser-indirect-drive')).toMatchObject({
    page: { key: 'fusion-gain:laser-indirect-drive', subfields: ['own:plasma'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Best so far', value: '4.13 times the energy sent in' },
            { name: 'Experiment', value: 'National Ignition Facility, US, 2025-04-07' },
            { name: 'First above 1', value: '1.51 times, 2022-12-05' },
            { name: 'Not counted' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'highest gain 4.13' }],
  });
});

it('leaves a way open that has not', () => {
  for (const way of ['tokamak', 'laser-direct-drive']) {
    expect(factsOf(way).positions).toMatchObject([{ value: 'stated_open' }]);
  }
});
