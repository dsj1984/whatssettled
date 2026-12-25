import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (file: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8');
const item = {
  name: 'volcanoes.json',
  url: 'https://example.org/volcanoes.json',
  body: read('volcanoes.json'),
  context: {},
};
const records = readItem(adapter, item);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Evidence Credible', 'Evidence Strange') },
});

const named = (name: string) => {
  const record = records.find(({ title }) => title === name);
  if (!record) throw new Error(`${name} is missing`);
  return emitFacts(adapter, record);
};

it('repeats how good the evidence is', () => {
  expect(named('Panarea')).toMatchObject({
    page: { title: 'Has Panarea (Italy) erupted in the past 11,700 years?', opens: true },
    positions: [{ value: 'stated_open', original_word: 'Evidence Uncertain' }],
  });
  expect(named('Kula').positions).toMatchObject([{ value: 'candidate' }]);
  expect(named('Chaine des Puys').positions).toMatchObject([{ value: 'confirmed' }]);
});

it('counts an eruption that somebody saw as confirmed', () => {
  expect(named('Vesuvius')).toMatchObject({
    page: { opens: true },
    positions: [{ value: 'confirmed', original_word: 'Eruption Observed' }],
  });
});

it('puts a name in its usual order, and leaves claims to a territory out of the title', () => {
  expect(records.map(({ title }) => title)).toContain('Tarso Voon');
  const claimed = records.find(({ fields }) => String(fields.country).includes(' - '));
  if (!claimed) throw new Error('No claimed volcano');
  expect(emitFacts(adapter, claimed).page?.title).not.toContain(' - ');
});

it('stops when the list is cut short', () => {
  const body = item.body.replace(/"numberMatched": \d+/, '"numberMatched": 1206');
  expect(() => readItem(adapter, { ...item, body })).toThrow('of 1206 volcanoes');
});
