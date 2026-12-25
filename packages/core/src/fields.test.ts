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

it('has history as a field with parts of our own, and leaves archaeology in the humanities', () => {
  expect(placeOfSubfield('1202')?.rows).toMatchObject([{ id: 'history' }]);
  expect(placeOfOwnField('coded-documents')?.rows).toMatchObject([
    { id: 'history' },
    { id: 'history/coded-documents', parent_id: 'history' },
  ]);
  expect(placeOfSubfield('1204')?.rows[0].id).toBe('arts-and-humanities');
  expect(OPEN_FIELDS.has('history')).toBe(true);
});

it('has linguistics as one field, which OpenAlex files in two places', () => {
  for (const subfield of ['1203', '3310'])
    expect(placeOfSubfield(subfield)?.rows).toMatchObject([{ id: 'linguistics' }]);
  expect(OPEN_FIELDS.has('linguistics')).toBe(true);
  // Scholars argue for a reading of a script, and test a rule of grammar.
  expect(placeOfOwnField('writing-systems')).toMatchObject({
    field: 'linguistics',
    tier: 'interpretive',
    rows: [{ id: 'linguistics' }, { id: 'linguistics/writing-systems', parent_id: 'linguistics' }],
  });
  expect(placeOfOwnField('grammar')?.tier).toBe('empirical');
});
