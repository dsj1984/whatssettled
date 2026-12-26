import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const item = {
  name: 'tag_collection.html',
  url: 'https://miplib.zib.de/tag_collection.html',
  body: read('collection.html'),
  context: {},
};
const records = readItem(adapter, item);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('>hard<', '>nearly<') },
});

const withStatus = (status: string) =>
  records
    .filter(({ fields }) => fields.status === status)
    .map((record) => emitFacts(adapter, record).positions[0]?.value);

it('counts a problem as solved however long the proof took', () => {
  expect(new Set(withStatus('easy'))).toEqual(new Set(['solved_unspecified']));
  expect(new Set(withStatus('hard'))).toEqual(new Set(['solved_unspecified']));
  expect(new Set(withStatus('open'))).toEqual(new Set(['open']));
});

it('says that no plan exists, or that every plan can be bettered', () => {
  const answers = records.map((record) =>
    JSON.stringify(emitFacts(adapter, record).statements[0]?.context_json),
  );
  expect(answers.some((text) => text.includes('No plan meets all the conditions'))).toBe(true);
  expect(answers.some((text) => text.includes('every plan can be bettered'))).toBe(true);
  expect(answers.some((text) => text.includes('*'))).toBe(false);
});

it('stops when a column is gone', () => {
  const changed = { ...item, body: item.body.replace('>Submitter<', '>Sender<') };
  expect(() => readItem(adapter, changed)).toThrow('Submitter');
});
