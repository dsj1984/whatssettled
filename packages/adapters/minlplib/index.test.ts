import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const item = {
  name: 'instancedata.csv',
  url: 'https://www.minlplib.org/instancedata.csv',
  body: read('instancedata.csv'),
  context: { statuses: read('minlplib.solu') },
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    context: { statuses: item.context.statuses.replaceAll('=opt=', '=perhaps=') },
  },
});

it('keeps a problem open while its best solution is not proved', () => {
  expect(factsOf('4stufen')).toMatchObject({
    page: { key: 'minlplib:4stufen', subfields: ['msc:90'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Best known so far', value: 'A plan with the value 116,329.6706' },
            { name: 'What no plan can beat' },
            {},
            {},
          ],
        },
      },
    ],
    positions: [{ value: 'open', original_word: 'best known' }],
  });
});

it('counts a problem without any solution as solved', () => {
  const found = records.find(({ fields }) => fields.status === '=inf=');
  expect(factsOf(found?.native_id ?? '')).toMatchObject({
    statements: [
      { context_json: { facts: [{ value: 'No plan meets all the conditions' }, {}, {}] } },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'infeasible' }],
  });
});

it('leaves out a problem that the list of solutions does not name', () => {
  const statuses = item.context.statuses.replaceAll('4stufen', 'other');
  expect(readItem(adapter, { ...item, context: { statuses } })).toHaveLength(records.length - 1);
});
