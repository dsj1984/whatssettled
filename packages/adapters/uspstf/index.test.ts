import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The parts of each page that are read, without the text of the recommendation.
const folder = path.join(import.meta.dirname, 'fixtures');
const items = readdirSync(folder).map((file) => {
  const name = path.basename(file, '.txt');
  return {
    name,
    url: `https://uspstf.ahrq.gov/uspstf/recommendation/${name}`,
    body: readFileSync(path.join(folder, file), 'utf8'),
    context: {},
  };
});
const itemOf = (name: string) => {
  const item = items.find((each) => each.name === name);
  if (!item) throw new Error(`${name} is missing`);
  return item;
};
const factsOf = (name: string) =>
  readItem(adapter, itemOf(name)).map((record) => emitFacts(adapter, record));

const breast = itemOf('breast-cancer-screening');
describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...breast, body: breast.body.replace("'> B</span>", "'> E</span>") },
});

it('makes one page for each group of people, with the grade in the words of the task force', () => {
  const [first, ...others] = factsOf('breast-cancer-screening');
  expect(first).toMatchObject({
    page: {
      title: 'Breast Cancer: Screening (Women aged 40 to 74 years)',
      subfields: ['2730', '2714'],
    },
    statements: [
      {
        body: 'Do the benefits outweigh the harms? Service: “Breast Cancer: Screening”. Group: “Women aged 40 to 74 years”.',
        context_json: {
          facts: [
            { name: 'Grade', value: 'B' },
            { name: 'What the grade means' },
            { name: 'Decided', value: '2024-04-30' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'Grade B', asserted_at: '2024-04-30' }],
  });
  expect(others.map(({ positions }) => positions[0]?.value)).toEqual([
    'stated_open',
    'stated_open',
  ]);
});

it('tells a small benefit from none', () => {
  const values = factsOf('aspirin-to-prevent-cardiovascular-disease-preventive-medication').map(
    ({ positions }) => positions[0]?.value,
  );
  expect(values).toEqual(['mixed', 'not_replicated']);
});

it('joins two services for the same people when the grade is the same, and leaves out others', () => {
  const oral = factsOf('oral-health-adults-screening-preventive-interventions');
  expect(oral).toHaveLength(1);
  expect(oral[0]?.page?.subfields).toEqual(['3500', '2714']);
  expect(factsOf('falls-prevention-community-dwelling-older-adults-interventions')).toEqual([]);
});

it('opens no page for a topic that has no grade any more', () => {
  expect(factsOf('immunizations-for-adults')).toEqual([]);
});

it('reads the list until it shows nothing new, and then each topic once', async () => {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    const page = Number(/PAGE=(\d)/.exec(url)?.[1] ?? 0);
    const link = (name: string) => `<a href='/uspstf/recommendation/${name}'>x</a>`;
    return {
      url,
      body: [link('a') + link('b'), link('b') + link('c')][page - 1] ?? '',
      etag: null,
    };
  };
  const context = { http: { get } } as unknown as Parameters<typeof adapter.fetch>[0];
  const names = [];
  for await (const { name } of adapter.fetch(context)) names.push(name);
  expect(names).toEqual(['a', 'b', 'c']);
  expect(asked).toHaveLength(6);
});
