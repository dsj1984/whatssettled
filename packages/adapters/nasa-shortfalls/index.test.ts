import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'list');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/nasa-shortfalls/list/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says what is missing, and what for', () => {
  const record = records.find(({ native_id }) => native_id === '2026-17.05');
  if (!record) throw new Error('The need is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'nasa-shortfall:2026-17.05',
      title: 'Provide aerial mobility on Titan',
      subfields: ['2202'],
    },
    statements: [
      {
        body: null,
        context_json: {
          facts: [
            {
              name: 'Needed to',
              value: 'provide robotic access to subsurface and atmospheric regimes',
            },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', asserted_at: '2026-01-12', said_by: 'nasa' }],
  });
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

it('copies no pointer to another document of NASA', () => {
  expect(records.filter(({ title }) => /ESDMD|Reference|\.$/.test(title ?? ''))).toEqual([]);
});
