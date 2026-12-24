import { beforeEach, describe, expect, it } from 'vitest';
import { World } from './testing.ts';

let world: World;
/** A repeat by one of the paper's own authors, which their evidence row says. */
function byOwnAuthor(dimension: 'replicated' | 'reproduced', value: string): void {
  world.assert('C1', dimension, value, 'other-ai');
  const said = world.data.assertions.at(-1);
  const [paper] = world.data.evidence;
  if (!said || !paper) throw new Error('Nothing to change');
  world.data.evidence.push({ ...paper, id: 'E99', details_json: { shares_authors: true } });
  said.evidence_id = 'E99';
}
const rule = () => world.headline[0];

beforeEach(() => {
  world = new World();
  for (const field of world.data.fields) field.tier = 'empirical';
  world.claim('C1', { effect: 'reports' });
});

describe('each headline rule for findings', () => {
  it('E1: retracted, whatever the repeats found', () => {
    world.assert('C1', 'replicated', 'passed', 'outsider');
    world.assert('C1', 'retracted', 'retracted', 'journal');
    expect(world.headline).toEqual(['E1', 'The paper behind this has been retracted.']);
  });

  it('E3: repeats that differ', () => {
    world.assert('C1', 'replicated', 'passed', 'outsider');
    world.assert('C1', 'replicated', 'failed', 'journal');
    expect(world.headline).toEqual(['E3', 'Repeat studies of this paper had different results.']);
  });

  it('E4: not found again', () => {
    world.assert('C1', 'replicated', 'failed', 'outsider');
    expect(world.headline).toEqual(['E4', 'Reported, but a repeat study did not find it.']);
    world.assert('C1', 'replicated', 'failed', 'journal');
    expect(world.headline[1]).toBe('Reported, but repeat studies did not find it.');
  });

  it('E5: found again', () => {
    world.assert('C1', 'replicated', 'passed', 'outsider');
    expect(world.headline).toEqual(['E5', 'Reported, and found again by a repeat study.']);
  });

  it('E10: found again in part', () => {
    world.assert('C1', 'replicated', 'partial', 'outsider');
    expect(world.headline).toEqual([
      'E10',
      'Reported, and only partly found again by a repeat study.',
    ]);
  });

  it('E6 and E7: only the same data was used again', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    expect(rule()).toBe('E7');
    world.assert('C1', 'reproduced', 'partial', 'journal');
    expect(world.headline).toEqual([
      'E6',
      'Reported, but running the same data again raised problems.',
    ]);
  });

  it('E11: only the authors tried it again', () => {
    byOwnAuthor('replicated', 'passed');
    expect(rule()).toBe('E11');
  });

  it('E9: nothing on record, also without a link to the paper', () => {
    expect(world.headline).toEqual(['E9', 'Reported. We know of no outside check.']);
    world.data.claim_statements.length = 0;
    expect(rule()).toBe('E9');
  });
});

describe('what counts', () => {
  it('does not count a repeat by the authors for or against', () => {
    byOwnAuthor('replicated', 'failed');
    world.assert('C1', 'replicated', 'passed', 'outsider');
    expect(rule()).toBe('E5');
  });

  it('adds problems with the data to the result of new studies', () => {
    world.assert('C1', 'replicated', 'passed', 'outsider');
    world.assert('C1', 'reproduced', 'failed', 'outsider');
    expect(world.headline).toEqual([
      'E5',
      'Reported, and found again by a repeat study. Running the same data again raised problems.',
    ]);
  });

  it('adds a warning by the publisher, and drops a retraction that was undone', () => {
    world.assert('C1', 'retracted', 'expression_of_concern', 'journal', { on: '2020-01-01' });
    expect(world.headline).toEqual([
      'E9',
      'Reported. We know of no outside check. The publisher has warned readers about the paper.',
    ]);
    world.assert('C1', 'retracted', 'retracted', 'journal', { on: '2021-01-01' });
    expect(rule()).toBe('E1');
    world.assert('C1', 'retracted', 'reinstated', 'journal', { on: '2022-01-01' });
    expect(world.headline).toEqual(['E9', 'Reported. We know of no outside check.']);
  });
});
