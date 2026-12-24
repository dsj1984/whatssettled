import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter as mammalDiversity } from '../mammal-diversity/index.ts';
import { adapter } from './index.ts';

const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8');

const species = readItem(mammalDiversity, {
  name: 'mammals.csv',
  url: 'https://zenodo.org/records/21654811',
  body: read('../mammal-diversity/fixtures/mammals.csv'),
  context: {},
});
const keyOf = (record: (typeof species)[number]) =>
  emitFacts(mammalDiversity, record).refs.find((ref) => ref.scheme === 'animal-name')?.value ?? '';
const keys = new Map(species.map((record) => [String(record.fields.name), keyOf(record)]));

const item = {
  name: 'mammals.json',
  url: 'https://services.itis.gov/',
  body: read('fixtures/mammals.json'),
  context: { names: [...keys.values()].join(' ') },
};
const records = new Map(readItem(adapter, item).map((record) => [record.native_id, record]));

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"usage": "valid"', '"usage": "accepted"') },
});

describe('itis', () => {
  // Drawn at random from 839 pairs and read one by one on 2026-12-24.
  const golden: { name: string; itis: string; status: string; part_of: string | null }[] =
    JSON.parse(read('fixtures/golden-pairs.json'));

  it('finds the same animal in both lists, in all 100 pairs that were read', () => {
    expect(golden).toHaveLength(100);
    for (const { name, itis, status, part_of } of golden) {
      const record = records.get(keys.get(name) ?? '');
      expect([name, record?.title, record?.fields]).toMatchObject([
        name,
        itis,
        { status, part_of },
      ]);
    }
  });

  it('does not take a raccoon for an opossum with the same last word, author and year', () => {
    const key = keys.get('Tlacuatzin insularis') ?? 'missing';
    expect(key).toMatch(/^didelphidae-/);
    expect(records.has(key)).toBe(false);
  });

  it('says in words which species an animal belongs to', () => {
    const word = (name: string) => {
      const record = records.get(keys.get(name) ?? '');
      return record && emitFacts(adapter, record).positions[0]?.original_word;
    };
    expect(word('Canis rufus')).toBe('Valid species');
    expect(word('Bdeogale omnivora')).toBe('Subspecies of Bdeogale crassicauda');
    expect(word('Otomys auratus')).toBe('Another name for Otomys irroratus');
  });

  it('refuses an answer that was cut short', async () => {
    const http = {
      get: async () => ({
        status: 200,
        body: item.body.replace(/"numFound": \d+/, '"numFound": 90000'),
        etag: null,
      }),
    };
    const run = async () => {
      for await (const _ of adapter.fetch({
        http,
        repoRoot: '',
        known: () => [],
        asked: () => [],
      }));
    };
    await expect(run()).rejects.toThrow('of 90000 names');
  });
});
