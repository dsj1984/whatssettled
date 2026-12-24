import { fieldByNumber, OPEN_FIELDS, placeOfOwnField } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { AREAS, areaOf } from './areas.ts';

it('gives every field that may have problems exactly one area', () => {
  const listed = AREAS.flatMap((area) => area.fields);
  expect(new Set(listed).size).toBe(listed.length);
  for (const number of OPEN_FIELDS) {
    const id = fieldByNumber(number)?.id ?? placeOfOwnField(number)?.rows[0].id;
    expect(areaOf(id), `an area for ${id}, in areas.ts`).not.toBeNull();
  }
});

it('files a part of a field with the field', () => {
  expect(areaOf('mathematics/number-theory')?.slug).toBe('math');
  expect(areaOf('no-such-field')).toBeNull();
  expect(areaOf(null)).toBeNull();
});
