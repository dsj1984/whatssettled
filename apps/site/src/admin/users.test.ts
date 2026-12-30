import type { Volunteer, WorkCount } from '@whatssettled/core/volunteers';
import { expect, it } from 'vitest';
import { sortUsers, usersFor } from './users.ts';

const work = (more: Partial<WorkCount>): WorkCount => ({
  kind: 'claim',
  company: 'openai',
  outcome: 'confirmed',
  test: null,
  n: 1,
  last_at: 5,
  ...more,
});
const user = (id: string, more: Partial<Volunteer> = {}): Volunteer => ({
  id,
  accounts: [`github:${id}`],
  name: null,
  joined_at: Number(id),
  paused: false,
  trusted: false,
  agents: [],
  results: 0,
  work: [],
  ...more,
});
const users = [
  user('9', { work: [work({ n: 2 }), work({ test: 'right', n: 3 }), work({ test: 'wrong' })] }),
  user('10', { name: 'Ada', trusted: true, work: [work({ kind: 'year', company: 'xai', n: 7 })] }),
  user('11', { paused: true, agents: ['Codex'] }),
];
const names = (rows: readonly { name: string }[]) => rows.map(({ name }) => name);

it('keeps test jobs apart from answers', () => {
  expect(usersFor(users, {})[0]).toMatchObject({
    name: 'GitHub 9',
    status: 'new',
    answers: 2,
    confirmed: 2,
    tests_right: 3,
    tests: 4,
    last_at: 5,
  });
});

it('names an app once, however often it was connected', () => {
  const [row] = usersFor([user('1', { agents: ['Google', 'Claude', 'Google'] })], {});
  expect(row?.apps).toEqual(['Google', 'Claude']);
});

it('filters people, and counts only the work that fits', () => {
  expect(names(usersFor(users, { text: 'codex' }))).toEqual(['GitHub 11']);
  expect(names(usersFor(users, { text: 'github:10' }))).toEqual(['Ada']);
  expect(names(usersFor(users, { status: 'paused' }))).toEqual(['GitHub 11']);
  expect(names(usersFor(users, { kind: 'year' }))).toEqual(['Ada']);
  expect(usersFor(users, { kind: 'claim', ai: 'xai' })).toEqual([]);
});

it('sorts by any column, and the other way round', () => {
  const rows = usersFor(users, {});
  expect(names(sortUsers(rows, 'answers', false))).toEqual(['Ada', 'GitHub 9', 'GitHub 11']);
  expect(names(sortUsers(rows, 'answers', true))).toEqual(['GitHub 11', 'GitHub 9', 'Ada']);
  expect(names(sortUsers(rows, 'name', false))).toEqual(['Ada', 'GitHub 9', 'GitHub 11']);
});
