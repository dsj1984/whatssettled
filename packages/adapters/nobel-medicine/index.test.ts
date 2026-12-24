import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { followsMedicalRules, placeOfSubfield } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ENTRIES } from './names.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://api.nobelprize.org/2.1/nobelPrizes',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/prizes.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

// A prize is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('finds every prize it has an entry for', () => {
  expect(records.map(({ native_id }) => native_id).sort()).toEqual(Object.keys(ENTRIES).sort());
});

it('takes every title from the prize itself, and adds no text', () => {
  for (const record of records) {
    const motivation = String(record.fields.motivation).toLowerCase();
    expect(motivation).toContain(record.title?.toLowerCase());
    expect(emitFacts(adapter, record).statements[0]?.body).toBeNull();
  }
});

it('puts every page under the rules for medicine', () => {
  for (const { subfield } of Object.values(ENTRIES)) {
    const rows = placeOfSubfield(subfield)?.rows ?? [];
    expect(rows.some((row) => followsMedicalRules(row.openalex_id))).toBe(true);
  }
});

it('leaves out what was discredited or given up', () => {
  const kept = records.map(({ native_id }) => native_id);
  expect(item.body).toContain('Spiroptera carcinoma');
  expect(item.body).toContain('leucotomy');
  expect(kept.filter((id) => /^(?:1903|1926|1927|1934|1948|1959)-/.test(id))).toEqual([]);
  // The other prize of 1949 was for how the brain steers the organs.
  expect(kept.filter((id) => id.startsWith('1949-'))).toEqual(['1949-347']);
});

it('takes a later discovery by itself, but never a treatment', () => {
  const later = (motivation: string) =>
    readItem(adapter, {
      ...item,
      body: JSON.stringify({
        nobelPrizes: [
          {
            awardYear: '2031',
            laureates: [
              { id: '9', knownName: { en: 'A. Person' }, motivation: { en: motivation } },
            ],
          },
        ],
      }),
    }).map(({ title }) => title);
  expect(later('for the discovery of <i>Some</i> receptors')).toEqual(['Some receptors']);
  expect(later('for the discovery of a novel therapy against malaria')).toEqual([]);
});
