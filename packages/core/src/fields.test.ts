import { expect, it } from 'vitest';
import { OPEN_FIELDS, placeOfOwnField, placeOfSubfield } from './fields.ts';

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
