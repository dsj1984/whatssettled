import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'index',
  url: 'https://qiqc-op.com/api/index.json',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/index.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"Unsolved"', '"Disputed"') },
});

it('opens a page with the wording of the Zoo, under the number that never changes', () => {
  const record = readItem(adapter, item).find((each) => each.native_id === 'op_308ac6c848756630');
  if (!record) throw new Error('The record is missing');
  const { page, statements, positions } = emitFacts(adapter, record);
  expect(page).toMatchObject({
    key: 'qiqcop:op_308ac6c848756630',
    title: 'SIC-POVM existence in every dimension',
    opens: true,
  });
  expect(statements[0]).toMatchObject({ license_spdx: 'CC-BY-4.0' });
  expect(statements[0]?.body).toContain('exist in every finite dimension $d\\ge2$?');
  expect(positions).toMatchObject([{ value: 'open', original_word: 'Unsolved' }]);
});
