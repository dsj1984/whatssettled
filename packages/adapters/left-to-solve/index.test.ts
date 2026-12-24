import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter, isLeanName } from './index.ts';

// Real entries, one to three for each combination of status flags. The excerpts
// were removed, because the descriptions are not ours to republish.
const item = {
  name: 'page-00000.json',
  url: 'https://lefttosolve.com/api/problems',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/page.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"kind": "known"', '"kind": "retracted"') },
});

const records = readItem(adapter, item);

describe('left-to-solve', () => {
  it.each([
    ['open', false, false, 'open'],
    ['open', false, true, 'claimed'],
    ['open', true, false, 'solved_unspecified'],
    ['unformalized', false, false, 'open'],
    ['known', false, false, 'solved_unspecified'],
    ['known', false, true, 'solved_unspecified'],
    ['warmup', true, false, undefined],
  ])('reads %s, solved %s, claimed %s as %s', (kind, solved, claimed, value) => {
    const matching = records.filter(
      ({ fields }) =>
        fields.kind === kind && fields.solved === solved && fields.claimed === claimed,
    );
    expect(matching.length).toBeGreaterThan(0);
    for (const record of matching) {
      expect(emitFacts(adapter, record).positions[0]?.value).toBe(value);
    }
  });

  it('marks entries copied from Formal Conjectures with the commit they came from', () => {
    const bsd = records.find((each) => each.native_id === 'WeierstrassCurve.Affine.Rat.weakBSD');
    expect(bsd).toMatchObject({
      derived_from: 'formal-conjectures:WeierstrassCurve.Affine.Rat.weakBSD',
      derived_version: '9097e2f90e66d2f6244209cb1c07f7120d17ec53',
    });
  });

  it('links its own Erdős entries to the database they came from', () => {
    const record = records.find((each) => each.native_id === 'erdos-689');
    expect(record?.derived_from).toBe('erdos-db:689');
    expect(record && emitFacts(adapter, record).refs).toEqual([
      { scheme: 'erdos', value: '689', relation: 'same' },
    ]);
  });

  it('never saves descriptions', () => {
    for (const record of records) expect(record.fields).not.toHaveProperty('excerpt');
  });

  it.each([
    ['Erdos3.erdos_3.variants.gowers', true],
    ['Kourovka.1.40.kourovka_1_40', true],
    ['wp-abc-conjecture', false],
    ['tcs500-0022-one-way-functions', false],
    ['oeis-a002105', false],
  ])('tells whether %s is a Lean name', (id, expected) => {
    expect(isLeanName(id)).toBe(expected);
  });
});
