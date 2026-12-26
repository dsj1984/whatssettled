import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, askWho } from './index.ts';
import { manifest } from './manifest.ts';

// Names and links, without the prose, which has another license.
const list = {
  name: 'list',
  url: manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', 'list.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, list);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [list], unknownStatus: null });

it('asks who a master was', () => {
  expect(factsOf('master-of-the-playing-cards')).toMatchObject({
    page: {
      key: 'anonymous-master:master-of-the-playing-cards',
      title: 'Who was the Master of the Playing Cards?',
      subfields: ['1213'],
    },
    positions: [{ value: 'stated_open', original_word: 'anonymous master' }],
  });
});

it('leaves out artists whose names are known, and those without an article', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(ids).not.toContain('master-of-the-death-of-the-virgin-painter');
  expect(ids).not.toContain('stefan-lochner');
  expect(ids).not.toContain('master-of-amiens');
});

it.each([
  ['Bedford Master', 'Who was the Bedford Master?'],
  ['Master E. S.', 'Who was Master E. S.?'],
  ['Master with the Parrot', 'Who was the Master with the Parrot?'],
  ['Masters of the Gold Scrolls', 'Who were the Masters of the Gold Scrolls?'],
])('asks about %s', (name, question) => expect(askWho(name)).toBe(question));
