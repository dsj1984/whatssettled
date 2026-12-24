import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'works-0.json',
  url: 'https://api.crossref.org/works',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/works.json'), 'utf8'),
  context: {},
};

interface Update {
  readonly type: string;
  readonly on: string;
  readonly by?: string;
  readonly DOI?: string;
}

function answer(updates: readonly Update[]) {
  const work = {
    DOI: '10.1000/Paper',
    title: ['A paper'],
    publisher: 'A Publisher',
    'updated-by': updates.map(({ type, on, by = 'publisher', DOI = `10.1000/${type}` }) => ({
      type,
      DOI,
      source: by,
      updated: { 'date-time': `${on}T00:00:00Z` },
    })),
  };
  return { ...item, body: JSON.stringify({ message: { items: [work] } }) };
}

/** What stands about the paper after these notices. */
function standing(...updates: Update[]) {
  const [record] = readItem(adapter, answer(updates));
  if (!record) return null;
  const [assertion] = adapter.emit(record).assertions ?? [];
  return assertion ? [assertion.value, assertion.asserted_at] : null;
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: answer([{ type: 'vanished', on: '2020-01-01' }]),
});

describe('crossref', () => {
  it('knows a paper that was retracted, and links to the notice', () => {
    const record = readItem(adapter, item).find(
      ({ native_id }) => native_id === '10.1073/pnas.1209746109',
    );
    if (!record) throw new Error('The paper is not in the fixture');
    expect(adapter.emit(record)).toMatchObject({
      claims: [{ same_as: 'paper:10.1073/pnas.1209746109' }],
      assertions: [
        {
          dimension: 'retracted',
          value: 'retracted',
          source_url: 'https://doi.org/10.1073/pnas.2115397118',
          asserted_at: '2021-09-13',
        },
      ],
    });
  });

  it('counts a notice once, with the date of Retraction Watch, when the publisher has it too', () => {
    const [record] = readItem(
      adapter,
      answer([
        { type: 'retraction', on: '2020-02-02', by: 'retraction-watch' },
        { type: 'retraction', on: '2013-01-01' },
      ]),
    );
    expect(record?.fields.notices).toMatchObject([{ type: 'retraction', on: '2020-02-02' }]);
  });

  it('lets a later correction stand beside a retraction without undoing it', () => {
    const retraction = { type: 'retraction', on: '2020-01-01' };
    const correction = { type: 'correction', on: '2021-01-01' };
    expect(standing(retraction, correction)).toEqual(['retracted', '2020-01-01']);
    expect(standing(correction)).toEqual(['corrected', '2021-01-01']);
    expect(standing({ type: 'expression_of_concern', on: '2019-01-01' }, retraction)).toEqual([
      'retracted',
      '2020-01-01',
    ]);
    expect(standing(retraction, { type: 'reinstatement', on: '2022-01-01' })).toEqual([
      'reinstated',
      '2022-01-01',
    ]);
  });

  it('keeps nothing about a paper with no notice, or only a new edition', () => {
    expect(standing()).toBeNull();
    expect(standing({ type: 'new_edition', on: '2020-01-01' })).toBeNull();
  });

  it('asks about forty papers at a time, and only by names that Crossref can read', async () => {
    const asked: string[][] = [];
    const http = {
      get: async (url: string) => {
        asked.push((new URL(url).searchParams.get('filter') ?? '').split(','));
        return { status: 200, body: '{"message":{"items":[]}}', etag: null };
      },
    };
    const dois = Array.from({ length: 41 }, (_, i) => `10.1000/${i}`);
    const known = (scheme: string) =>
      scheme === 'doi' ? ['wiebe_2004', '10.1000/a,b', '10.1000/a b', ...dois] : [];
    for await (const _ of adapter.fetch({ http, repoRoot: '', known, asked: () => [] }));
    expect(asked.map((list) => list.length)).toEqual([40, 1]);
    expect(asked.flat()).toEqual(dois.map((doi) => `doi:${doi}`));
  });
});
