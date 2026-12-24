import { expect, it } from 'vitest';
import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset } from './dataset.ts';
import {
  allShares,
  fieldShares,
  percentSettled,
  settledShares,
  whyNoShare,
} from './settled-share.ts';
import { states } from './testing.ts';

const at = (area: string, index = states) =>
  settledShares(index).find((share) => share.area === area) ?? expect.fail(`no ${area}`);

it('counts yes and no as settled, and a proof nobody has read as open', () => {
  expect(at('math')).toMatchObject({ settled: 3, fresh: 0, total: 7 });
});

it('counts planets that have no page', () => {
  expect(at('physical')).toMatchObject({ settled: 54, fresh: 2, total: 55 });
  expect(at('physical').parts).toEqual([
    { part: 'done', text: '52 settled earlier', href: '/browse?ring=planets.earlier.physical' },
    { part: 'fresh', text: '2 recently settled', href: '/browse?ring=planets.recent.physical' },
    { part: 'rest', text: '1 not settled', href: '/browse?ring=planets.open.physical' },
  ]);
});

it('reads only the latest version of an entry, and none that left the list', () => {
  const data = buildStates();
  const [first, second] = data.source_records.filter((r) => r.source_id === 'exoplanet-eu');
  const version = data.source_record_versions.find((v) => v.source_record_id === first?.id);
  if (!first || !second || !version) expect.fail('no planets');
  second.gone_at = SAMPLE_AS_OF;
  data.source_record_versions.unshift({
    ...version,
    id: `${version.id}-newer`,
    fields_json: { status: 'Retracted', year: '2026' },
    observed_at: '2099-01-01T00:00:00Z',
  });
  const index = indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true });
  expect(at('physical', index)).toMatchObject({ settled: 53, total: 54 });
});

it('counts early approvals with a decision', () => {
  expect(at('life')).toMatchObject({ settled: 2, fresh: 0, total: 4 });
});

it('counts a study as settled only when repeats by others agree', () => {
  expect(at('society')).toMatchObject({ settled: 2, fresh: 0 });
  expect(at('society').total).toBeGreaterThan(5);
});

it('keeps last year as recent until the new one is 90 days old', () => {
  const january = indexDataset(buildStates(), { asOf: '2027-01-02T00:00:00Z', sample: true });
  expect(at('physical', january)).toMatchObject({ fresh: 2, period: 'since January 2026' });
  const later = indexDataset(buildStates(), { asOf: '2027-05-02T00:00:00Z', sample: true });
  expect(at('physical', later)).toMatchObject({ fresh: 0, period: 'in 2027' });
});

it('never rounds up to everything or down to nothing', () => {
  expect(percentSettled({ settled: 999, total: 1000 })).toBe(99);
  expect(percentSettled({ settled: 1, total: 1000 })).toBe(1);
  expect(percentSettled({ settled: 0, total: 9 })).toBe(0);
  expect(percentSettled({ settled: 9, total: 9 })).toBe(100);
});

it('gives a field a ring only when a list has enough entries in it', () => {
  expect(fieldShares(states, 'physics')).toMatchObject([
    { field: 'physics', unit: 'reported planets', total: 55, medical: false },
  ]);
  expect(fieldShares(states, 'mathematics')).toEqual([]);
  expect(whyNoShare(states, 'physics')).toBeNull();
  expect(whyNoShare(states, 'mathematics')).toMatch(/too few/);
  // A part without a ring says nothing, or every small list would.
  expect(whyNoShare(states, 'mathematics/number-theory')).toBeNull();
});

it('shows a part in place of a field when the part holds every entry', () => {
  const shares = fieldShares(states, 'mathematics', 5);
  expect(shares.map(({ field }) => field)).toEqual(['mathematics/number-theory']);
});

it('marks the rings that are about health', () => {
  expect(fieldShares(states, 'medicine', 1).some(({ medical }) => medical)).toBe(true);
});

it('puts every field either under its area or under those without a number', () => {
  const { areas, without, tooFew } = allShares(states);
  expect(areas.map(({ slug }) => slug)).toEqual(['physical']);
  expect(without.map(({ id }) => id)).toContain('computer-science');
  expect(tooFew.map(({ id }) => id)).toContain('mathematics');
  expect([...without, ...tooFew].map(({ id }) => id)).not.toContain('physics');
});

it('leaves out computed results, whose list keeps almost only those that passed', () => {
  expect(fieldShares(states, 'computer-science', 1)).toEqual([]);
});

it('uses the same three lines and one period for every list', () => {
  const shares = settledShares(states);
  for (const { parts } of shares) {
    expect(parts.map(({ text }) => text.replace(/^[\d,]+ /, ''))).toEqual([
      'settled earlier',
      'recently settled',
      'not settled',
    ]);
  }
  expect(new Set(shares.map(({ period }) => period)).size).toBe(1);
});

it('takes 90 days when enough was settled in them, and the year otherwise', () => {
  const data = buildStates();
  const solved = data.positions.filter((p) => p.source_id === 'erdos-db' && p.value !== 'open');
  const on = (date: string) => {
    for (const position of solved) position.asserted_at = date;
    const index = indexDataset(data, { asOf: '2026-12-24T00:00:00Z', sample: true });
    return fieldShares(index, 'mathematics', 5)[0];
  };
  expect(on('2026-12-01')).toMatchObject({ fresh: 3, period: 'in the last 90 days' });
  expect(on('2026-03-01')).toMatchObject({ fresh: 3, period: 'in 2026' });
  expect(on('2025-12-31')).toMatchObject({ fresh: 0, period: 'in 2026' });
});
