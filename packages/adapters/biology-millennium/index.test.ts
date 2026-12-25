import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ENTRIES } from './names.ts';

const item = {
  name: 'problems.html',
  url: 'https://millenniumproblems.bio/',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/problems.html'), 'utf8'),
  context: {},
};

function factsOf(id: string) {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Being on the page is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('finds every problem that we have a question for', () => {
  expect(adapter.parse(item).map(({ native_id }) => native_id)).toEqual(Object.keys(ENTRIES));
  expect(factsOf('four-letter-code')).toMatchObject({
    page: { title: 'A cell with a four-letter genetic code', names: ['The quadruplet cell'] },
    positions: [{ value: 'stated_open' }],
  });
});

it('drops a problem that leaves the page, and refuses a page without the list', () => {
  const body = item.body.replace('Improve Rubisco', 'Something new');
  expect(adapter.parse({ ...item, body }).map(({ native_id }) => native_id)).not.toContain(
    'rubisco',
  );
  expect(() => adapter.parse({ ...item, body: '<html></html>' })).toThrow('no list');
});
