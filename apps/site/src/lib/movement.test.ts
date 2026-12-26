import type { Change } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import type { SiteIndex } from './dataset.ts';
import { ownUpdates, recentChanges } from './lists.ts';
import { isMovement, newsBehind, ownReason } from './movement.ts';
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
    asserted_at: null,
    source_record_version_id: `v_${observed_at}`,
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

  describe('an answer that changed because of us', () => {
    const [run] = states.data.runs;
    const [version] = states.data.source_record_versions;
    if (!run || !version) throw new Error('The fixtures have no run or no record');
    const moved = change(position.statement_id);
    /** The same source on two days, read by two versions of our reader or by one. */
    const read = (parsers: [string, string], dates: [string | null, string | null]) => {
      const days = ['2026-12-01T00:00:00Z', '2026-12-20T05:00:00Z'];
      const runs = days.map((started_at, i) => ({
        ...run,
        id: `run_${i}`,
        started_at,
        outcome: 'ok' as const,
        parser_version: parsers[i] ?? '',
      }));
      return {
        ...withData({
          positions: days.map((day, i) => ({
            ...seen(day, i === 0 ? 'open' : 'proved'),
            asserted_at: dates[i] ?? null,
            source_record_version_id: `v_${i}`,
          })),
        }),
        recordVersions: new Map(
          days.map((_, i) => [`v_${i}`, { ...version, id: `v_${i}`, run_id: `run_${i}` }]),
        ),
        runsBySource: new Map([[position.source_id, runs.toReversed()]]),
      };
    };

    it.each([
      ['a new version of our reader', ['1', '2'], [null, null]],
      ['a paper we read again', ['1', '1'], ['2026-12-10', '2026-12-10']],
      ['an old answer we had missed', ['1', '1'], ['2008-05-21', '2009-10-01']],
      ['an answer from an earlier year', ['1', '1'], ['2008', '2009']],
    ] as const)('is a correction: %s', (_, parsers, dates) => {
      const index = read([...parsers], [...dates]);
      expect(isMovement(index, moved)).toBe(false);
      expect(ownReason(index, moved)).toBe('correction');
    });

    it.each([
      ['the same reader, without dates', ['2', '2'], [null, null]],
      ['a new date, also with a new reader', ['1', '2'], ['2026-10-01', '2026-12-18']],
      ['a date with only this year', ['1', '1'], ['2025', '2026']],
    ] as const)('is news: %s', (_, parsers, dates) => {
      expect(isMovement(read([...parsers], [...dates]), moved)).toBe(true);
    });

    it('is a correction when we read the same record differently', () => {
      const index = read(['1', '1'], [null, null]);
      for (const p of index.data.positions) p.source_record_version_id = 'v_0';
      expect(ownReason(index, moved)).toBe('correction');
    });
  });

  it('tells one piece of news once', () => {
    const positions = [
      seen('2026-12-01T00:00:00Z', 'open'),
      seen('2026-12-20T05:00:00Z', 'proved'),
    ];
    const first = { ...change(position.statement_id), id: 'h_1' };
    const later = { ...change(position.statement_id, '2026-12-20T18:00:00Z'), id: 'h_2' };
    const index = withData({ positions, changes: [first, later] });
    expect(recentChanges(index, 5).items.map(({ id }) => id)).toEqual(['h_1']);
  });

  it('does not count a source that repeats a claim, and leads with an answer', () => {
    const other = (observed_at: string, value: string) => ({
      ...seen(observed_at, value),
      id: `other_${observed_at}`,
      source_id: 'another-source',
    });
    const moved = change(position.statement_id);
    const noted = [seen('2026-12-01T00:00:00Z', 'open'), seen('2026-12-20T05:00:00Z', 'claimed')];
    const repeated = withData({ positions: [...noted, other('2026-12-02T00:00:00Z', 'proved')] });
    expect(isMovement(repeated, moved)).toBe(false);
    expect(ownReason(repeated, moved)).toBe('repeat');

    const both = withData({
      positions: [
        ...noted,
        other('2026-12-02T00:00:00Z', 'open'),
        other('2026-12-20T05:30:00Z', 'proved'),
      ],
    });
    expect(newsBehind(both, moved)).toMatchObject({ now: { value: 'proved' } });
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
    expect(ownUpdates(index)).toMatchObject([
      { reason: 'reading', total: 3, others: 0, before: 'Open.' },
    ]);
  });
});
