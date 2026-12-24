import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const item = {
  name: 'artifacts.json',
  url: 'https://reprodb.github.io/assets/data/artifacts.json',
  body: fixture('artifacts.json'),
  context: { authors: fixture('paper_authors_map.json') },
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"functional"', '"replicated"') },
});

const PAPER = {
  conference: 'SOSP',
  category: 'systems',
  year: 2023,
  title: 'A paper',
  badges: ['reproduced'],
  paper_url: null,
};
type Changes = Partial<Record<keyof typeof PAPER, unknown>>;
const read = (papers: Changes[], authors: string[] = []) =>
  readItem(adapter, {
    ...item,
    body: JSON.stringify(papers.map((paper) => ({ ...PAPER, ...paper }))),
    context: {
      authors: JSON.stringify([
        { conference: 'SOSP', artifact_year: 2023, title: 'A Paper', authors, doi_url: null },
      ]),
    },
  });
const authorsOf = (...authors: string[]) =>
  read([{}], authors).map((record) => emitFacts(adapter, record).actors[0]?.name)[0];
const titleOf = (title: string) => read([{ title }])[0]?.title;

describe('reprodb', () => {
  it('reads a badge as a check by the committee of that conference', () => {
    const record = readItem(adapter, item).find(({ title }) => title?.startsWith('Grove'));
    if (!record) throw new Error('Grove is not in the fixture');
    expect(record.url).toBe('https://doi.org/10.1145/3600006.3613172');
    expect(emitFacts(adapter, record)).toMatchObject({
      actors: [
        { name: 'Sharma et al. (2023)' },
        { name: 'SOSP 2023 artifact evaluation committee' },
      ],
      assertions: [
        { dimension: 'claimed' },
        {
          dimension: 'reproduced',
          value: 'passed',
          actor_id: 'study-sosp-2023-artifact-evaluation',
          source_url: 'https://sysartifacts.github.io/sosp2023/results',
        },
      ],
      refs: [{ scheme: 'doi', value: '10.1145/3600006.3613172' }],
    });
  });

  it('leaves out a paper whose code was only made available, because that says no result', () => {
    expect(read([{ badges: ['Available', 'Functional'] }, { badges: [] }])).toEqual([]);
  });

  it('knows the ways in which conferences write their badges', () => {
    const badges = ['Badges: Available + Functional + Reusable', 'Reproduced'];
    expect(read([{ badges }])[0]?.fields.badges).toEqual([
      'available',
      'functional',
      'reproduced',
      'reusable',
    ]);
  });

  it('makes one paper of two entries with the same title', () => {
    const records = read([{ title: 'A paper', badges: ['functional'] }, { title: 'A  Paper' }]);
    expect(records.map(({ fields }) => fields.badges)).toEqual([['functional', 'reproduced']]);
  });

  it('cleans up titles', () => {
    expect(titleOf('Vote&amp;Check for Ef\uFB01cient E&#38;F')).toBe(
      'Vote&Check for Efficient E&F',
    );
    expect(titleOf('A paper (USENIX Security 2026 Artifact)')).toBe('A paper');
    expect(titleOf('A paper -- Artifacts')).toBe('A paper');
    expect(titleOf('Twenty Years of Sharing Artifacts')).toBe('Twenty Years of Sharing Artifacts');
  });

  it('links to the results of the conference when the address of the paper is broken', () => {
    const urls = [null, 'https://doi.org/3458817.1', 'https://www.usenix.org/a'];
    expect(
      read(urls.map((paper_url, at) => ({ paper_url, title: `Paper ${at}` }))).map(
        ({ url }) => url,
      ),
    ).toEqual([
      'https://sysartifacts.github.io/sosp2023/results',
      'https://sysartifacts.github.io/sosp2023/results',
      'https://www.usenix.org/a',
    ]);
  });

  it('names authors as readers would cite them', () => {
    expect(authorsOf()).toBe('Authors at SOSP 2023');
    expect(authorsOf('Ralf Jung 0002')).toBe('Jung (2023)');
    expect(authorsOf('Jesse De Meulemeester', 'Erik van der Kouwe')).toBe(
      'De Meulemeester and van der Kouwe (2023)',
    );
    expect(authorsOf('Sam King Jr.', 'B C', 'D E')).toBe('King et al. (2023)');
  });

  it('asks for the papers and for the names of their authors', async () => {
    const asked: string[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(url);
        return { status: 200, body: `[${asked.length}]`, etag: null };
      },
    };
    const items = [];
    for await (const each of adapter.fetch({
      http,
      repoRoot: '',
      known: () => [],
      asked: () => [],
    })) {
      items.push(each);
    }
    expect(items).toMatchObject([{ body: '[1]', context: { authors: '[2]' } }]);
    expect(asked[1]).toBe('https://reprodb.github.io/assets/data/paper_authors_map.json');
  });
});
