import type { Change } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import type { SiteIndex } from './dataset.ts';
import { ownUpdates, recentChanges } from './lists.ts';
import { isMovement } from './movement.ts';
import { states } from './testing.ts';

const [position] = states.data.positions;
const link = states.data.assertions.flatMap((assertion) => {
  const [first] = states.statementsByClaim.get(assertion.claim_id ?? '') ?? [];
  return first ? [{ assertion, statement: first }] : [];
})[0];
if (!position || !link) throw new Error('The fixtures have no position or no claim');

const change = (statement_id: string, at = '2026-12-20T06:00:00Z'): Change => ({
  id: 'h_1',
  statement_id,
  at,
  kind: 'headline',
  before_text: 'Open.',
  after_text: 'A proof is claimed.',
  source_url: 'https://example.org/',
});
const withData = (data: Partial<SiteIndex['data']>): SiteIndex => ({
  ...states,
  data: { ...states.data, ...data },
});

describe('what moved', () => {
  const seen = (observed_at: string, value: string) => ({
    ...position,
    id: `o_${observed_at}`,
    observed_at,
    value,
  });

  it('counts a source that changed its answer, and not one we read for the first time', () => {
    const before = seen('2026-12-01T00:00:00Z', 'open');
    const now = seen('2026-12-20T05:00:00Z', 'claimed');
    const moved = change(position.statement_id);
    expect(isMovement(withData({ positions: [before, now] }), moved)).toBe(true);
    expect(isMovement(withData({ positions: [now] }), moved)).toBe(false);
    // A new record with the same answer is an edit.
    const same = { ...now, value: 'open' };
    expect(isMovement(withData({ positions: [before, same] }), moved)).toBe(false);
    // An old change of mind did not cause this.
    const late = change(position.statement_id, '2026-12-28T00:00:00Z');
    expect(isMovement(withData({ positions: [before, now] }), late)).toBe(false);
  });

  it('counts a recent check from a source we already read', () => {
    const { assertion, statement } = link;
    const check = (observed_at: string, asserted_at: string | null) => ({
      ...assertion,
      observed_at,
      asserted_at,
    });
    const isNews = (asserted_at: string | null, readBefore: boolean) => {
      const now = check('2026-12-20T05:00:00Z', asserted_at);
      const earlier = check('2026-12-01T00:00:00Z', null);
      const index = {
        ...withData({ positions: [], assertions: readBefore ? [earlier, now] : [now] }),
        assertionsByClaim: new Map([[assertion.claim_id ?? '', [now]]]),
      };
      return isMovement(index, change(statement.statement_id));
    };
    expect(isNews('2026-12-19', true)).toBe(true);
    expect(isNews('2026-12-19', false)).toBe(false);
    expect(isNews('2024-12-19', true)).toBe(false);
    expect(isNews('2026', true)).toBe(false);
  });

  it('keeps our own updates apart, with the same ones as one entry', () => {
    const changes = [1, 2, 3].map((n) => ({ ...change(position.statement_id), id: `h_${n}` }));
    const index = withData({ positions: [], changes });
    expect(recentChanges(index, 5).items).toEqual([]);
    expect(ownUpdates(index)).toMatchObject([{ total: 3, others: 0, before: 'Open.' }]);
  });
});
