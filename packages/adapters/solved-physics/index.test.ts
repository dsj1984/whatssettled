import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The section, without its prose, which has another license.
const item = {
  name: 'List_of_unsolved_problems_in_physics',
  url: 'https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_physics',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/physics.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const titles = records.map(({ title }) => title);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

// The section is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says when a puzzle was solved, and files it by its heading', () => {
  expect(factsOf('Solar neutrino problem')).toMatchObject({
    page: { key: 'physics:solar-neutrino-problem', subfields: ['3103'] },
    statements: [
      {
        context_json: {
          facts: [{ url: 'https://en.wikipedia.org/wiki/Solar_neutrino_problem' }],
        },
      },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'solved, 1968–2001' }],
  });
  // One without an article has no link beside the list.
  expect(factsOf('Existence of time crystals').statements[0]?.context_json).toEqual({});
  expect(factsOf('Existence of time crystals').page?.subfields).toEqual(['3104']);
  expect(factsOf('Proton radius puzzle').positions[0]?.original_word).toBe('solved');
});

it('shares the page of the prize that honors the same answer', () => {
  expect(factsOf('Existence of gravitational waves').page).toMatchObject({
    key: 'nobel-physics:2017-941',
    opens: 'alone',
  });
  expect(factsOf('Origin of mass of most elementary particles').page?.key).toBe(
    'nobel-physics:2013-887',
  );
});

it('leaves out recent answers', () => {
  expect(item.body).toContain('2001–2026');
  expect(item.body).toContain('Solar abundance problem');
  expect(titles.filter((title) => /topological|abundance/.test(title ?? ''))).toEqual([]);
});

it('stops when the section is gone', () => {
  const body = item.body.replaceAll('id="Problems_solved_in_the_past_30_years"', 'id="Other"');
  expect(() => adapter.parse({ ...item, body })).toThrow('has no section');
});
