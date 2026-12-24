import { beforeEach, describe, expect, it } from 'vitest';
import { World } from './testing.ts';

let world: World;
const rule = () => world.headline[0];

beforeEach(() => {
  world = new World();
  for (const field of world.data.fields) field.tier = 'computational';
  world.claim('C1', { effect: 'reports' });
});

describe('each headline rule for computed results', () => {
  it('C1: retracted, whatever the checks found', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    world.assert('C1', 'retracted', 'retracted', 'journal');
    expect(world.headline).toEqual(['C1', 'The paper behind this has been retracted.']);
  });

  it('C2: checks that differ, of one kind or of both', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    world.assert('C1', 'replicated', 'failed', 'journal');
    expect(world.headline).toEqual(['C2', 'Reported. Outside checks had different results.']);
  });

  it('C3: not the same result', () => {
    world.assert('C1', 'reproduced', 'failed', 'outsider');
    expect(world.headline).toEqual([
      'C3',
      'Reported, but an outside check did not get the same result.',
    ]);
  });

  it('C4: an attempt of their own counts for more than running the same thing', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    world.assert('C1', 'replicated', 'passed', 'journal');
    expect(world.headline).toEqual([
      'C4',
      'Reported, and an independent attempt got the same result.',
    ]);
  });

  it('C5: the same thing run again', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    expect(world.headline).toEqual([
      'C5',
      'Reported, and somebody else ran the same thing and got the same result.',
    ]);
  });

  it('C6: only part of it', () => {
    world.assert('C1', 'replicated', 'partial', 'outsider');
    expect(world.headline).toEqual([
      'C6',
      'Reported, and an outside check got only part of the result.',
    ]);
  });

  it('C7: only the lab itself, also through its own system', () => {
    world.assert('C1', 'reproduced', 'passed', 'lab-ai');
    expect(rule()).toBe('C7');
    world.assert('C1', 'reproduced', 'failed', 'outsider');
    expect(rule()).toBe('C3');
  });

  it('C8: nothing on record, also without a claim', () => {
    expect(world.headline).toEqual(['C8', 'Reported. We know of no outside check.']);
    world.data.claim_statements.length = 0;
    expect(rule()).toBe('C8');
  });

  it('adds a warning by the publisher', () => {
    world.assert('C1', 'reproduced', 'passed', 'outsider');
    world.assert('C1', 'retracted', 'expression_of_concern', 'journal');
    expect(world.headline[1]).toMatch(/same result\. The publisher has warned readers/);
  });
});
