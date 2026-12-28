import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Real entries of 2026-12-28. Descriptions and the names of contributors were removed.
const items = ['physics', 'biology'].map((name) => ({
  name,
  url: `https://lefttosolve.com/api/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.json`), 'utf8'),
  context: {},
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
