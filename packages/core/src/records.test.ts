import { describe, expect, it } from 'vitest';
import { assertion, claim } from './records.ts';

const validClaim = {
  id: 'C1',
  kind: 'result',
  title: 'A proof',
  claimed_at: '2026-12-19',
  not_shown: null,
  source_url: 'https://example.org/paper',
  source_record_id: null,
  supersedes_id: null,
};
const validAssertion = {
  id: 'a_0123456789abcdef',
  claim_id: 'C1',
  statement_version_id: null,
  dimension: 'machine_checked',
  value: 'passed',
  actor_id: 'a-checker',
  method: 'ran_checker',
  method_detail: null,
  evidence_id: null,
  review_id: null,
  source_record_version_id: null,
  source_url: 'https://example.org/log',
  asserted_at: null,
  observed_at: '2026-12-23T05:17:00Z',
};

describe('row schemas', () => {
  it('accept valid rows', () => {
    expect(claim.parse(validClaim)).toEqual(validClaim);
    expect(assertion.parse(validAssertion)).toEqual(validAssertion);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', '/relative'])(
    'refuse %j as a link',
    (source_url) => {
      expect(claim.safeParse({ ...validClaim, source_url }).success).toBe(false);
    },
  );

  it('refuse a column that does not exist', () => {
    expect(claim.safeParse({ ...validClaim, solved: true }).success).toBe(false);
  });

  it('refuse an assertion about nothing', () => {
    expect(assertion.safeParse({ ...validAssertion, claim_id: null }).success).toBe(false);
  });

  it('refuse a value from another dimension', () => {
    expect(assertion.safeParse({ ...validAssertion, value: 'accepted' }).success).toBe(false);
  });

  it('require the time we observed it, in UTC', () => {
    for (const observed_at of [null, '2026-12-23', '2026-12-23T05:17:00+02:00']) {
      expect(assertion.safeParse({ ...validAssertion, observed_at }).success).toBe(false);
    }
  });
});
