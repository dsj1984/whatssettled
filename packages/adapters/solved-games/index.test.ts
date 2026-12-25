import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The section, without its prose, which has another license.
const item = {
  name: 'Solved_game',
  url: 'https://en.wikipedia.org/wiki/Solved_game',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/games.html'), 'utf8'),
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
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('says how a game was solved, and when', () => {
  expect(factsOf('Connect Four')).toMatchObject({
    page: { key: 'game:connect-four', subfields: ['own:games'] },
    positions: [{ value: 'solved_unspecified', original_word: 'solved, 1988' }],
  });
  expect(factsOf('English draughts (checkers)').positions[0]?.original_word).toBe(
    'weakly solved, 2007',
  );
});

it('leaves out games that are partly solved, or whose solution is in doubt', () => {
  expect(item.body).toContain('Chess');
  for (const name of ['Chess', 'Go', 'Othello (Reversi)']) expect(titles).not.toContain(name);
});

it('stops when the section is gone', () => {
  const body = item.body.replaceAll('id="Weak-solves"', 'id="Other"');
  expect(() => adapter.parse({ ...item, body })).toThrow('has no section');
});
