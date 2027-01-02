import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Some cases of each term, as they were on 2027-01-02.
const item = {
  name: 'terms.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/terms.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

/** What a fetch asks for, with an answer for each address. */
async function fetchWith(answer: (url: string) => string) {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    return { status: 200, body: answer(url), etag: null };
  };
  const items = [];
  const context = { http: { get }, repoRoot: '', known: () => [], asked: () => [] };
  for await (const each of adapter.fetch(context)) items.push(each);
  return { asked, items };
}

// A case is decided or not, so there is no word that could be new.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('gives the holding in the words of the Court, without later corrections', () => {
  const { page, positions, statements } = factsOf('25-459');
  expect(page?.title).toBe('How did the US Supreme Court rule in Salazar v. Paramount Global?');
  expect(positions).toMatchObject([{ value: 'solved_unspecified', asserted_at: '2026-12-09' }]);
  expect(JSON.stringify(statements)).toContain('"value":"An individual qualifies as');
});

it('leaves a case open that was heard and not decided', () => {
  expect(factsOf('25-579')).toMatchObject({
    page: {
      title: 'How will the US Supreme Court rule in Department of Air Force v. Prutehi Guahan?',
    },
    positions: [{ value: 'stated_open', asserted_at: '2026-10-07' }],
  });
});

it('leaves out cases that ended without an answer, and urgent requests', () => {
  const titles = records.map(({ title }) => title).join();
  expect(titles).not.toContain('Hamm v. Smith');
  expect(titles).not.toContain('OK Charter School Board');
  expect(titles).not.toContain('People Not Politicians');
});

it('reads a list for each term and the newest list of arguments', async () => {
  const { asked, items } = await fetchWith(() => '<table></table>');
  expect(items).toHaveLength(1);
  expect(asked.filter((url) => url.includes('/slipopinion/')).length).toBeGreaterThanOrEqual(9);
  expect(asked.at(-1)).toMatch(/argument_transcript\/20\d\d$/);
});
