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
/** Taken from a paper or a question, which a source of its own opens a page for. */
const isStated = ({ native_id, fields }: (typeof records)[number]) =>
  /^(?:mo|arxiv)-\d/.test(native_id) && fields.kind !== 'unformalized';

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
      (record) =>
        record.fields.kind === kind &&
        record.fields.solved === solved &&
        record.fields.claimed === claimed &&
        !record.fields.pending &&
        !isStated(record),
    );
    expect(matching.length).toBeGreaterThan(0);
    for (const record of matching) {
      expect(emitFacts(adapter, record).positions[0]?.value).toBe(value);
    }
  });

  it.each([
    // Solved in its own formal wording, which can differ from the question.
    ['mo-490919', 'claimed'],
    ['mo-510714', 'solved_unspecified'],
  ])('puts %s on the page of its question, as %s', (id, value) => {
    const record = records.find((each) => each.native_id === id);
    if (!record) throw new Error(`${id} is missing`);
    const { page, positions } = emitFacts(adapter, record);
    expect(page).toMatchObject({ key: `mathoverflow:${id.slice('mo-'.length)}`, opens: false });
    expect(positions).toMatchObject([{ value }]);
  });

  it.each([
    ['mo-218145', 'open', 'mathoverflow:218145'],
    ['arxiv-1809.07191', 'open', 'arxiv-problem:1809.07191'],
    ['arxiv-1809.07191', 'unformalized', 'arxiv-problem:1809.07191'],
  ])('takes %s, listed as %s, as open when it was asked', (native_id, kind, key) => {
    const [record] = records;
    if (!record) throw new Error('No records');
    const fields = { ...record.fields, kind, solved: false, claimed: false };
    const { page, positions } = emitFacts(adapter, { ...record, native_id, fields });
    expect(page).toMatchObject({ key, opens: false });
    expect(positions).toMatchObject([{ value: 'stated_open' }]);
  });

  it.each([
    ['open', false, 'claimed', 'Proof accepted · statement being verified'],
    ['unformalized', false, 'claimed', 'Proof accepted · statement being verified'],
    // Already settled, so the review of one more proof changes nothing.
    ['known', false, 'solved_unspecified', 'known'],
    ['open', true, 'solved_unspecified', 'open, solved'],
  ])('reads a pending proof of %s, solved %s, as %s', (kind, solved, value, original_word) => {
    const [record] = records;
    if (!record) throw new Error('No records');
    const fields = { ...record.fields, kind, solved, claimed: false, pending: true };
    const { positions } = emitFacts(adapter, { ...record, fields });
    expect(positions).toMatchObject([{ value, original_word }]);
  });

  it('puts a pending proof on the page of a question as a claim', () => {
    const [record] = records;
    if (!record) throw new Error('No records');
    const fields = { ...record.fields, kind: 'open', solved: false, claimed: false, pending: true };
    const facts = emitFacts(adapter, { ...record, native_id: 'mo-218145', fields });
    expect(facts.positions).toMatchObject([{ value: 'claimed' }]);
  });

  it('saves pending only when it is true', () => {
    const saved = (id: string) => records.find((each) => each.native_id === id)?.fields.pending;
    expect(saved('wpc-langlands-functoriality')).toBe(true);
    expect(saved('ComplexityTheory.P_ne_NP')).toBeUndefined();
  });

  it('asks for no page for its other entries', () => {
    for (const record of records.filter((each) => !isStated(each))) {
      expect(emitFacts(adapter, record).page).toBeNull();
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
