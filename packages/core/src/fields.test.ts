import { expect, it } from 'vitest';
import { OPEN_FIELDS, placeOfCode, placeOfOwnField, placeOfSubfield } from './fields.ts';

it('files a part that OpenAlex lacks under the field that it belongs to', () => {
  const place = placeOfOwnField('security');
  expect(place).toMatchObject({
    field: '17',
    tier: 'computational',
    rows: [
      { id: 'computer-science', parent_id: null, openalex_id: 'fields/17' },
      { id: 'computer-science/security', parent_id: 'computer-science', openalex_id: null },
    ],
  });
  expect(OPEN_FIELDS.has(place?.field ?? '')).toBe(true);
  expect(placeOfOwnField('astrology')).toBeNull();
});

it('has artificial intelligence as a field, which OpenAlex files under computer science', () => {
  const place = placeOfSubfield('1702');
  expect(place).toMatchObject({
    field: 'artificial-intelligence',
    rows: [{ id: 'artificial-intelligence', parent_id: null, openalex_id: 'subfields/1702' }],
  });
  expect(OPEN_FIELDS.has(place?.field ?? '')).toBe(true);
});

it('has astronomy as a field with parts, which OpenAlex files under physics', () => {
  expect(placeOfCode('3103')).toMatchObject({
    field: 'astronomy',
    rows: [{ id: 'astronomy', parent_id: null, openalex_id: 'subfields/3103' }],
  });
  expect(placeOfCode('own:cosmology')).toMatchObject({
    field: 'astronomy',
    tier: 'empirical',
    rows: [{ id: 'astronomy' }, { id: 'astronomy/cosmology', parent_id: 'astronomy' }],
  });
  expect(placeOfCode('1912')?.rows.at(-1)?.id).toBe('astronomy/solar-system');
  expect(placeOfCode('3106')?.rows[0]).toMatchObject({ id: 'physics', name: 'Physics' });
  expect(OPEN_FIELDS.has('astronomy')).toBe(true);
});
