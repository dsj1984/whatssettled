import { expect, it } from 'vitest';
import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset } from './dataset.ts';
import { percentSettled, settledShares } from './settled-share.ts';
import { states } from './testing.ts';

const at = (area: string, index = states) =>
  settledShares(index).find((share) => share.area === area) ?? expect.fail(`no ${area}`);

it('counts yes and no as settled, and a proof nobody has read as open', () => {
  expect(at('math')).toMatchObject({ held: 2, fell: 1, total: 7 });
  expect(at('math').news).toBe('1 more is checked by computer and waits for a reader');
});

it('counts planets that have no page', () => {
  expect(at('physical')).toMatchObject({ held: 3, fell: 1, total: 5 });
  expect(at('physical').news).toBe('2 confirmed planets found in 2026');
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
  expect(at('physical', index)).toMatchObject({ held: 1, fell: 2, total: 4 });
});

it('counts early approvals with a decision', () => {
  expect(at('life')).toMatchObject({ held: 1, fell: 1, total: 4, news: null });
});

it('counts a study as settled only when repeats by others agree', () => {
  expect(at('society')).toMatchObject({ held: 1, fell: 1 });
  expect(at('society').total).toBeGreaterThan(5);
  expect(at('society').news).toBeNull();
});

it('still shows last year when a new year has nothing yet', () => {
  const january = indexDataset(buildStates(), { asOf: '2027-01-02T00:00:00Z', sample: true });
  expect(at('physical', january).news).toBe('2 confirmed planets found in 2026');
  const later = indexDataset(buildStates(), { asOf: '2028-01-02T00:00:00Z', sample: true });
  expect(at('physical', later).news).toBeNull();
});

it('never rounds up to everything or down to nothing', () => {
  expect(percentSettled({ held: 999, fell: 0, total: 1000 })).toBe(99);
  expect(percentSettled({ held: 1, fell: 0, total: 1000 })).toBe(1);
  expect(percentSettled({ held: 0, fell: 0, total: 9 })).toBe(0);
  expect(percentSettled({ held: 5, fell: 4, total: 9 })).toBe(100);
});
