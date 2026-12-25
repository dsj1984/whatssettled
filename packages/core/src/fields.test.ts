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

it('files gene regulation and design under genetics, with its rules', () => {
  for (const id of ['gene-regulation', 'biological-design'])
    expect(placeOfCode(`own:${id}`)).toMatchObject({ field: '13', tier: 'empirical' });
});

it('files research on research as a part of the social sciences', () => {
  expect(placeOfCode('own:research-on-research')).toMatchObject({
    field: '33',
    tier: 'empirical',
    rows: [{ parent_id: null }, { name: 'Research on research' }],
  });
});
