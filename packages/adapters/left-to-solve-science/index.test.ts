import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Real entries of 2026-12-28. Descriptions and the names of contributors were removed.
const items = ['physics', 'biology', 'cs', 'chemistry', 'neurology'].map((name) => ({
  name,
  url: `https://lefttosolve.com/api/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.json`), 'utf8'),
  context: { 'median-comparisons': 'theorem main : True := by\n  sorry' },
}));
const [physics] = items;
if (!physics) throw new Error('No fixtures');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...physics, body: physics.body.replace('"checking"', '"withdrawn"') },
});

const records = items.flatMap((item) => readItem(adapter, item));
const recordOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return record;
};
const withStatus = (status: string) => {
  const record = recordOf('sharp-quantum-bell-setting-bound');
  return emitFacts(adapter, { ...record, fields: { ...record.fields, status } });
};

it.each([
  ['open', [{ value: 'open' }]],
  // Lean accepted a proof, and nobody has compared its statement with the problem.
  ['checking', [{ value: 'claimed', original_word: 'Proof accepted · statement being verified' }]],
  ['settled', [{ value: 'solved_unspecified' }]],
  // The statement is at fault, which says nothing about the question.
  ['flagged', []],
])('reads %s', (status, positions) => {
  expect(withStatus(status).positions).toMatchObject(positions);
});

it('files a problem under its science, and under the mathematics it needs', () => {
  expect(emitFacts(adapter, recordOf('sharp-quantum-bell-setting-bound')).page?.subfields).toEqual([
    'own:mathematical-physics',
    'msc:81P',
    'msc:81',
  ]);
  expect(emitFacts(adapter, recordOf('ell-graph-suppressors-moran-bd')).page?.subfields).toEqual([
    'own:mathematical-biology',
    'msc:92',
  ]);
});

it('stays open however many bounds were computed, and counts them', () => {
  const { positions, statements } = emitFacts(
    adapter,
    recordOf('cubic-lattice-bond-percolation-threshold'),
  );
  expect(positions).toMatchObject([{ value: 'open' }]);
  expect(statements[0]?.context_json.facts).toContainEqual({
    name: 'Results checked there',
    value: '2, the latest on December 28, 2026',
  });
});

it('links each paper once', () => {
  const [statement] = emitFacts(adapter, recordOf('sharp-quantum-bell-setting-bound')).statements;
  const facts = statement?.context_json.facts as { name: string }[];
  expect(facts.filter(({ name }) => name === 'Reference')).toEqual([
    { name: 'Reference', value: 'arXiv 2611.37893', url: 'https://arxiv.org/abs/2611.37893' },
    {
      name: 'Reference',
      value: '10.1103/PhysRevLett.23.880',
      url: 'https://doi.org/10.1103/PhysRevLett.23.880',
    },
  ]);
});

it('goes to the page that asks the same', () => {
  expect(emitFacts(adapter, recordOf('klarner-constant-lattice-animals')).page).toMatchObject({
    key: 'left-to-solve:klarner-constant-polyomino-growth',
    opens: false,
  });
  expect(
    emitFacts(adapter, recordOf('lieb-oxford-inequality-optimal-constant')).page,
  ).toMatchObject({ opens: 'alone', also: ['open-quantum:M19'] });
});

it('never saves descriptions or who sent a result', () => {
  expect(JSON.stringify(records)).not.toMatch(/not ours to copy|someone/);
});

it('reads the lists that name one subject and give no references', () => {
  const { page, positions, statements } = emitFacts(adapter, recordOf('median-comparisons'));
  expect(page).toMatchObject({ subfields: ['own:theory'], opens: true, also: [] });
  expect(positions).toMatchObject([{ value: 'claimed' }]);
  expect(statements[0]?.context_json.facts).toEqual([
    { name: 'Subject', value: 'Algorithms & data structures' },
    { name: 'What counts as an answer', value: 'A proof that the program Lean accepts' },
  ]);
  expect(emitFacts(adapter, recordOf('bicyclic-graph-maximal-energy')).page?.subfields).toEqual([
    'own:mathematical-chemistry',
    'msc:05',
  ]);
});

it('keeps the statement in Lean beside the entry, and none where there is none', () => {
  const leanOf = (id: string) =>
    emitFacts(adapter, recordOf(id)).statements[0]?.context_json.in_lean;
  expect(leanOf('median-comparisons')).toEqual({
    text: 'theorem main : True := by\n  sorry',
    url: 'https://github.com/lefttosolve2/open-math-agents/blob/main/statements/median-comparisons.lean',
    license_spdx: 'Apache-2.0',
  });
  expect(leanOf('bicyclic-graph-maximal-energy')).toBeUndefined();

  // As an entry was stored before the statements were read.
  const old = recordOf('median-comparisons');
  const { lean: _, ...fields } = old.fields;
  expect(
    emitFacts(adapter, { ...old, fields }).statements[0]?.context_json.in_lean,
  ).toBeUndefined();
});

it('opens a page for a single machine too', () => {
  expect(emitFacts(adapter, recordOf('bb6-tape-1e64')).page).toMatchObject({
    key: 'left-to-solve:bb6-tape-1e64',
    subfields: ['own:theory', 'msc:03'],
  });
});

it('reads neurology from the main list, which says the status in other words', () => {
  const { page, positions, statements } = emitFacts(adapter, recordOf('ctln-proper-sources-die'));
  expect(page?.subfields).toEqual(['own:mathematical-neuroscience', 'msc:92', 'msc:37']);
  expect(positions).toMatchObject([
    { value: 'claimed', source_url: 'https://lefttosolve.com/neurology/p/ctln-proper-sources-die' },
  ]);
  expect(statements[0]?.context_json.facts).toContainEqual({
    name: 'What counts as an answer',
    value: 'A proof that the program Lean accepts',
  });
  const [open] = emitFacts(adapter, recordOf('ctln-clique-rule-threshold-linear')).positions;
  expect(open?.value).toBe('open');
});

it('refuses a neurology list that goes on after its first page', () => {
  const list = items.find(({ name }) => name === 'neurology');
  if (!list) throw new Error('No fixture');
  const body = JSON.stringify({ ...JSON.parse(list.body), total: 201 });
  expect(() => readItem(adapter, { ...list, body })).toThrow('goes on');
});

it('writes a power in a title without braces', () => {
  expect(emitFacts(adapter, recordOf('quadratic-uncertainty-principle')).page?.title).toBe(
    'Quadratic uncertainty principle: AND needs 2^(Ω(n)) quadratic phases',
  );
});
