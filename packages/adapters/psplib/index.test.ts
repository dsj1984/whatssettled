import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const items = ['j60', 'j120'].map((set) => ({
  name: 'download_merged.php',
  url: `https://www.om-db.wi.tum.de/psplib/download_merged.php?set=${set}&mode=sm`,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${set}.json`), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The library says yes or no, and has no status words. Ten projects make one record.
describeAdapterContract(
  { ...adapter, guards: { ...adapter.guards, minRecords: 7 } },
  { fixtures: items, unknownStatus: null, complete: true },
);

it('settles a set when the best plan of all ten projects is known', () => {
  expect(factsOf('j60-1')).toMatchObject({
    page: {
      key: 'project-plan:j60-1',
      title: 'What is the quickest plan for each of the 60-job projects in “j60-1”?',
      subfields: ['msc:90'],
    },
    positions: [{ value: 'solved_unspecified', original_word: '10 of 10 proven optimal' }],
  });
});

it('keeps a set open while one project is, and shows both bounds', () => {
  const { positions, statements } = factsOf('j60-9');
  expect(positions[0]?.value).toBe('open');
  expect(statements[0]?.context_json).toMatchObject({
    topic: {
      lists: [
        {
          entries: expect.arrayContaining([
            { name: 'Project 1', text: 'Between 82 and 87 units of time' },
          ]),
        },
        {},
      ],
    },
  });
});

it('puts ten projects on each page', () => {
  for (const { fields } of records) expect(fields.projects).toHaveLength(10);
});
