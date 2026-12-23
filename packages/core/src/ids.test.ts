import { describe, expect, it } from 'vitest';
import {
  type AssertionIdentity,
  assertionId,
  formatId,
  parseId,
  positionId,
  sourceRecordVersionId,
} from './ids.ts';

const assertion: AssertionIdentity = {
  claim_id: 'C1',
  statement_version_id: null,
  dimension: 'machine_checked',
  value: 'passed',
  actor_id: 'a-checker',
  source_url: 'https://example.org/log',
  asserted_at: '2026-12-20',
};

describe('numbered IDs', () => {
  it('round-trips', () => {
    expect(parseId('problem', formatId('problem', 7))).toBe(7);
  });

  it.each(['S7', 'P0', 'P07', 'P7 ', 'P', '7'])('does not read %j as a problem', (id) => {
    expect(parseId('problem', id)).toBeNull();
  });

  it.each([0, -1, 1.5, Number.NaN])('refuses the number %s', (number) => {
    expect(() => formatId('claim', number)).toThrow(RangeError);
  });
});

describe('content-derived IDs', () => {
  // Published IDs must resolve for ever, so a change here breaks existing links.
  it('never changes for the same content', () => {
    expect(assertionId(assertion)).toMatchInlineSnapshot(`"a_550804f8f33a4d6d"`);
    expect(
      positionId({
        statement_id: 'S21',
        source_id: 'a-registry',
        value: 'open',
        asserted_at: null,
        derived_version: null,
        returns: 0,
      }),
    ).toMatchInlineSnapshot(`"o_5fe21e3df7a025fe"`);
  });

  it('differs when any part differs', () => {
    const variants: AssertionIdentity[] = [
      assertion,
      { ...assertion, claim_id: 'C2' },
      { ...assertion, claim_id: null, statement_version_id: 'C1' },
      { ...assertion, value: 'failed' },
      { ...assertion, asserted_at: null },
      { ...assertion, asserted_at: '' },
    ];
    expect(new Set(variants.map(assertionId)).size).toBe(variants.length);
  });

  it('names a record version by record and content', () => {
    expect(sourceRecordVersionId('a-registry:42', 'ab'.repeat(32))).toBe(
      'a-registry:42@abababababababab',
    );
    expect(() => sourceRecordVersionId('a-registry:42', 'abc')).toThrow(TypeError);
  });
});
