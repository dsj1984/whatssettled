import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { manifest } from './manifest.ts';

// Seven letters, with names, numbers, codes and links alone.
const context: Record<string, string> = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'fixtures', 'minerals.json'), 'utf8'),
);
const item = { name: 'minerals.json', url: manifest.homeUrl, body: '', context };
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, context: { D: '#[[Dolomite]]<sup>Z</sup> (calcite: 1791) 5.AB.10' } },
});

it('confirms a mineral with a number, and an old one without', () => {
  expect(factsOf('parapierrotite')).toMatchObject({
    page: {
      key: 'mineral:parapierrotite',
      title: 'Is parapierrotite a mineral of its own?',
      subfields: ['own:minerals'],
    },
    positions: [{ value: 'confirmed', original_word: expect.stringMatching(/^IMA\d{4}-\d+$/) }],
  });
  expect(factsOf('diamond').positions).toMatchObject([
    { value: 'confirmed', original_word: 'grandfathered' },
  ]);
});

it('tells a doubtful name, one never approved and one that was struck out apart', () => {
  const value = (id: string) => factsOf(id).positions[0]?.value;
  expect(value('delvauxite')).toBe('stated_open');
  expect(value('manganoshadlunite')).toBe('candidate');
  expect(value('manganese')).toBe('discarded');
});

it('reads the members of a group, and not the name of the group', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(ids).toEqual(expect.arrayContaining(['monazite-ce', 'julgoldite-mg']));
  expect(ids).not.toContain('monazite');
  // One step between two minerals.
  expect(ids).not.toContain('plagionite');
});
