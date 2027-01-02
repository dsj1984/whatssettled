import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// 40 of the 1,375 notices, as they were on 2027-01-02.
const item = {
  name: 'notices.csv',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/notices.csv'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const linesOf = (id: string) =>
  (factsOf(id).statements[0]?.context_json.facts ?? []) as { name: string; value: string }[];
const answerOf = (id: string) => linesOf(id).find(({ name }) => name === 'The answer')?.value;

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('Pending', 'Paused') },
});

it('counts the best answer that a substance got', () => {
  // Notice 92 was refused, and notice 129 was not.
  expect(factsOf('sucrose-fatty-acid-esters')).toMatchObject({
    page: { title: 'Does the FDA question the safety of sucrose fatty acid esters in food?' },
    positions: [{ value: 'solved_unspecified', original_word: 'FDA has no questions' }],
  });
  expect(answerOf('sucrose-fatty-acid-esters')).toContain('not an approval');
});

it('does not count a notice that was taken back as an answer', () => {
  expect(factsOf('soy-isoflavone-extract').positions).toMatchObject([
    { value: 'inconclusive', original_word: expect.stringContaining('ceased to evaluate') },
  ]);
});

it('leaves a notice under review open', () => {
  const values = records.map((record) => emitFacts(adapter, record).positions[0]);
  expect(values.filter((each) => each?.original_word === 'Pending')[0]?.value).toBe('stated_open');
});
