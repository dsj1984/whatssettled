import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/claim-index.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"machine_check"', '"retraction"') },
});

const records = new Map(readItem(adapter, item).map((record) => [record.native_id, record]));
const factsOf = (id: string) => {
  const record = records.get(id);
  if (!record) throw new Error(`No fixture has ${id}`);
  return emitFacts(adapter, record);
};
const checksOf = (id: string) =>
  factsOf(id)
    .assertions.filter((each) => each.dimension === 'machine_checked')
    .map((each) => [each.actor_id, each.value]);

describe('crescent', () => {
  it('reads who claimed it, who checked it and how much each check covers', () => {
    expect(factsOf('ci-0002').claims).toMatchObject([
      { claimed_at: '2026-11-20', actor_ids: ['levent-alpoge'], actor_role: 'claimant' },
    ]);
    expect(checksOf('ci-0002')).toEqual([
      ['lean-fro-and-mathlib-initiative', 'passed'],
      ['michael-rubinstein', 'partial'],
      ['andrew-sutherland', 'passed'],
    ]);
  });

  it('gives one person one ID, however the name is written', () => {
    expect(factsOf('ci-0004').claims[0]?.actor_ids).toEqual([
      'levent-alpoge',
      'tristan-buckmaster',
    ]);
    expect(checksOf('ci-0029')).toContainEqual(['andrew-sutherland', 'passed']);
  });

  it("counts the authors' own check as theirs", () => {
    const [first] = factsOf('ci-0015').claims[0]?.actor_ids ?? [];
    expect(checksOf('ci-0015')).toEqual([[first, 'passed']]);
    expect(checksOf('ci-0016')).toEqual([['dror-aiger', 'passed']]);
  });

  it('records a reader without guessing what they concluded', () => {
    const { reviews, assertions } = factsOf('ci-0017');
    expect(reviews).toMatchObject([{ reviewer_id: 'jonathan-oppenheim' }]);
    expect(assertions.map((each) => each.dimension)).not.toContain('human_reviewed');
  });
});
