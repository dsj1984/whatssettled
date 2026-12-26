import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';
import { readLean } from './lean.ts';
import { manifest } from './manifest.ts';
import { subjectOf } from './subjects.ts';

const folder = path.join(import.meta.dirname, 'fixtures');
const context = { commit: manifest.git.commit ?? '' };
const itemOf = (name: string, body: string, more = {}) => ({
  name,
  url: manifest.git.url,
  body,
  context: { ...context, ...more },
});
// Real files of the library, chosen because they are short.
const items = readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.lean'))
  .sort()
  .map((name) => itemOf(name, readFileSync(path.join(folder, name), 'utf8')));

const halting = items.find(({ name }) => name.endsWith('Halting.lean'));
if (!halting) throw new Error('The fixture is missing');

// A theorem in the library has passed Lean, so there is no status word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('makes a page of a file, with its results listed', () => {
  const [record] = readItem(adapter, halting);
  if (!record) throw new Error('No record');
  const facts = emitFacts(adapter, record);
  expect(facts.page).toMatchObject({
    key: 'mathlib-topic:Computability/Halting',
    title: 'Computability theory and the halting problem',
    subfields: ['msc:68'],
  });
  expect(facts.statements).toMatchObject([
    {
      body: "A universal partial recursive function, Rice's theorem, and the halting problem.",
      license_spdx: 'Apache-2.0',
    },
  ]);
  expect(facts.positions).toMatchObject([{ tier: 'formal', value: 'proved' }]);
  const topic = topicOf(facts.statements[0]?.context_json ?? {});
  expect(topic?.findable).toBe(true);
  const [first] = topic?.lists[0]?.entries ?? [];
  expect(first).toMatchObject({ name: 'ComputablePred.rice', text: "Rice's Theorem" });
  const line = halting.body.split('\n')[Number(first?.at) - 1];
  expect(line).toContain('theorem rice ');
  expect(topic?.base).toBe(
    `${manifest.git.url}/blob/${context.commit}/Mathlib/Computability/Halting.lean#L`,
  );
});

it('adds the place to a heading that several files share', () => {
  const [record] = readItem(adapter, { ...halting, context: { ...context, shared: 'yes' } });
  expect(record?.title).toBe(
    'Computability theory and the halting problem (Computability, Halting)',
  );
});

it('makes no page of a small file, or of one about the proof assistant', () => {
  const small = '/-! # Small -/\ntheorem a : True := trivial\n';
  expect(readItem(adapter, itemOf('Mathlib/Order/Small.lean', small))).toEqual([]);
  expect(readItem(adapter, itemOf('Mathlib/Tactic/Halting.lean', halting.body))).toEqual([]);
});

it('takes the subject of the nearest folder', () => {
  expect(subjectOf('Topology/Sheaves/Stalks')).toBe('18');
  expect(subjectOf('Topology/Compactness/Lindelof')).toBe('54');
  expect(subjectOf('Unheard/Of')).toBe('00');
});

describe('reading Lean', () => {
  const names = (text: string) => readLean(text).results.map(({ name }) => name);

  it('puts the namespaces before a name', () => {
    expect(
      names(`namespace A.B
section
lemma one : True := trivial
end
section named
@[simp] protected theorem two : True := trivial
end named
theorem _root_.three : True := trivial
end A.B
theorem four : True := trivial`),
    ).toEqual(['A.B.one', 'A.B.two', 'three', 'four']);
  });

  it('skips comments, comments inside them, and private results', () => {
    expect(
      names(`/- theorem no /- theorem no -/ theorem no -/
-- theorem no : False
private theorem hidden : True := trivial
theorem yes : True := trivial`),
    ).toEqual(['yes']);
  });

  it('gives each result its own comment and line', () => {
    const { title, about, results } = readLean(`/-!
# A topic

What it is about.

## Main results
-/
/-- The first. -/
theorem one : True := trivial

theorem two : True := trivial`);
    expect({ title, about }).toEqual({ title: 'A topic', about: 'What it is about.' });
    expect(results).toEqual([
      { name: 'one', about: 'The first.', line: 9 },
      { name: 'two', about: '', line: 11 },
    ]);
  });
});
