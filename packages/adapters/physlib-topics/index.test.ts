import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { manifest } from './manifest.ts';

const folder = path.join(import.meta.dirname, 'fixtures');
const itemOf = (name: string, body: string) => ({
  name,
  url: manifest.git.url,
  body,
  context: { commit: manifest.git.commit ?? '' },
});
// Real files of the library.
const items = readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.lean'))
  .sort()
  .map((name) => itemOf(name, readFileSync(path.join(folder, name), 'utf8')));

const rotations = items.find(({ name }) => name.endsWith('Rotations.lean'));
if (!rotations) throw new Error('The fixture is missing');

// A result in the library has passed Lean, so there is no status word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('names the part of physics after a heading that leaves it out', () => {
  const [record] = readItem(adapter, rotations);
  if (!record) throw new Error('No record');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'physlib-topic:Relativity/LorentzGroup/Rotations',
      title: 'Rotations (relativity)',
      subfields: ['msc:83'],
    },
    positions: [{ tier: 'formal', value: 'proved' }],
  });
});

it('leaves out a file in which a proof is missing, and one that is about tools', () => {
  const missing = `${rotations.body}\ntheorem later : True := by sorry\n`;
  const promised = `${rotations.body}\n-- sorry, this comment is no proof\n`;
  expect(readItem(adapter, { ...rotations, body: missing })).toEqual([]);
  expect(readItem(adapter, { ...rotations, body: promised })).toHaveLength(1);
  expect(readItem(adapter, itemOf('Physlib/Meta/Rotations.lean', rotations.body))).toEqual([]);
});
