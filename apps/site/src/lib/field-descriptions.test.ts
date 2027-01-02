import { everyFieldId } from '@whatssettled/pipeline';
import { expect, it } from 'vitest';
import { AREAS } from './areas.ts';
import { AREA_DESCRIPTIONS, descriptionOf } from './field-descriptions.ts';

it('says in one line what each domain, field and subject covers', () => {
  const ids = [...everyFieldId()];
  expect(ids.length).toBeGreaterThan(300);
  expect(ids.filter((id) => descriptionOf(id) === null)).toEqual([]);
  const lines = [...Object.values(AREA_DESCRIPTIONS), ...ids.map(descriptionOf)];
  expect(AREAS.map(({ slug }) => AREA_DESCRIPTIONS[slug]).every(Boolean)).toBe(true);
  expect(lines.filter((line) => line && (line.length > 90 || line.endsWith('.')))).toEqual([]);
});
