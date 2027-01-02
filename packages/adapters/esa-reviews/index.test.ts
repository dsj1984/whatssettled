import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { SPECIES_URL } from './manifest.ts';

// Some species and their petitions, as the service gave them on 2027-01-02.
const item = {
  name: 'reviews.json',
  url: SPECIES_URL,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/reviews.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const answersTo = (name: RegExp) =>
  records
    .filter(({ title }) => name.test(title ?? ''))
    .map((record) => emitFacts(adapter, record).positions[0]);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Under Review"', '"Under Study"') },
});

it('gives the status of today to a species that somebody asked to protect', () => {
  expect(answersTo(/Canada Lynx/)).toMatchObject([
    { value: 'confirmed', original_word: 'Threatened', asserted_at: '2000-03-24' },
  ]);
  expect(answersTo(/Lake sturgeon/)).toMatchObject([
    { value: 'not_replicated', original_word: 'Not Warranted', asserted_at: '2024-04-23' },
  ]);
});

it('keeps a species open until the service decides', () => {
  const undecided = records.filter(({ fields }) => fields.status === 'Under Review');
  expect(undecided.length).toBeGreaterThan(0);
  for (const record of undecided)
    expect(emitFacts(adapter, record).positions[0]?.value).toBe('stated_open');
});

it('leaves out a listed species that no petition named', () => {
  const body = JSON.parse(item.body) as { petitions: unknown[] };
  const kept = readItem(adapter, { ...item, body: JSON.stringify({ ...body, petitions: [] }) });
  expect(kept.map(({ fields }) => fields.status)).not.toContain('Endangered');
  expect(kept.length).toBeGreaterThan(0);
});

it('tells populations and namesakes apart', () => {
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
  expect(titles).toContain(
    'Does the California Spotted Owl (Sierra Nevada mountain range) need protection under the US Endangered Species Act?',
  );
});
