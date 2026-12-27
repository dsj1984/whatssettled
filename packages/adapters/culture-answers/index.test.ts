import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'answers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/culture-answers/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const [first] = items;
if (!first) throw new Error('The answers are missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: {
    ...first,
    body: first.body.replace(/"verdict": "\w+"/, '"verdict": "unheard-of"'),
  },
  complete: true,
});

it('keeps what a paper settles apart from what it argues for', () => {
  expect(factsOf('w4399307883-codex-augiensis')).toMatchObject({
    page: {
      key: 'culture-answer:w4399307883-codex-augiensis',
      title: 'Was Codex Augiensis copied from Codex Boernerianus?',
      subfields: ['own:manuscripts'],
    },
    positions: [{ value: 'solved_unspecified' }],
  });
  expect(factsOf('w4410083026-parthenon-light').positions).toMatchObject([
    { value: 'argued', original_word: 'generally quite dark and dim' },
  ]);
});

it('calls a test of materials or visitors confirmed or not', () => {
  expect(factsOf('w2810340133-ivy-frost').positions).toMatchObject([{ value: 'confirmed' }]);
  expect(factsOf('w4294681269-novelda-stone').positions).toMatchObject([
    { value: 'not_replicated' },
  ]);
});

it('takes the words of each verdict from the sentence beside it', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.quote), native_id).toContain(String(fields.word));
});

it('settles ethics and philosophy by proof only, never by a survey or an experiment', () => {
  const proved = records.filter(({ fields }) =>
    ['1211', 'own:ethics'].includes(String(fields.subfield)),
  );
  for (const { native_id, fields } of proved)
    expect(fields, native_id).toMatchObject({
      verdict: 'settled',
      details: { 'Rests on': expect.stringMatching(/^A proof/) },
    });
});

it.each([
  ['1205', 'classics'],
  ['1211', 'philosophy'],
  ['own:doubtful-finds', 'doubtful finds'],
  ['own:ethics', 'ethics'],
  ['own:film', 'film'],
  ['own:heritage', 'conservation'],
  ['own:historical-events', 'historical events'],
  ['own:lost-things', 'lost ships'],
  ['own:manuscripts', 'manuscripts'],
  ['own:museums', 'museums'],
  ['own:roman-roads', 'Roman roads'],
  ['own:writing-systems', 'writing systems'],
])('has answers of subject %s, %s', (code) => {
  expect(records.filter(({ fields }) => fields.subfield === code).length).toBeGreaterThan(4);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});
