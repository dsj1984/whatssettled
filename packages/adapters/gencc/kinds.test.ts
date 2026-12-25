import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { kindsOf, MONDO } from './kinds.ts';

const term = (id: number, name: string, parents: number[], extra = '') =>
  `[Term]\nid: MONDO:${id}\nname: ${name}\n${extra}${parents
    .map((parent) => `is_a: MONDO:${parent} {source="OMIM:1"} ! a parent\n`)
    .join('')}`;
const ONTOLOGY = [
  'format-version: 1.2\n',
  term(1, 'disease', []),
  term(2, 'hereditary disease', [1]),
  term(3, 'tooth disorder', [1]),
  term(4, 'enamel disorder', [2, 3]),
  term(5, 'enamel disorder type 1', [2, 4]),
  term(6, 'old name', [1], 'is_obsolete: true\n'),
  '[Typedef]\nid: part_of\nname: part of\n',
].join('\n');

it('lists the kinds of a disease from the narrowest to the widest', () => {
  const kinds = kindsOf(ONTOLOGY, ['MONDO:5', 'MONDO:6', 'MONDO:5']);
  expect([...kinds]).toEqual([
    [
      'MONDO:5',
      [
        'enamel disorder type 1',
        'enamel disorder',
        'hereditary disease',
        'tooth disorder',
        'disease',
      ],
    ],
    ['MONDO:6', []],
  ]);
});

it('reads the ontology with the list, and keeps only what the list needs', async () => {
  const csv = 'disease_curie\nMONDO:3\n';
  const get = async (url: string) => ({
    status: 200,
    body: url === MONDO ? ONTOLOGY : csv,
    etag: null,
  });
  const items = [];
  for await (const item of adapter.fetch({ http: { get } } as never)) items.push(item);
  expect(items).toMatchObject([
    { body: csv, context: { kinds: '{"MONDO:3":["tooth disorder","disease"]}' } },
  ]);
});

it('still reads a record that was saved without kinds', () => {
  const body = readFileSync(path.join(import.meta.dirname, 'fixtures/submissions.csv'), 'utf8');
  const [record] = readItem(adapter, { name: 'list', url: MONDO, body, context: {} });
  if (!record) return expect.fail('no record');
  const { kinds: _, ...fields } = record.fields;
  expect(emitFacts(adapter, { ...record, fields }).page?.key).toMatch(/^gene-disease:/);
});
