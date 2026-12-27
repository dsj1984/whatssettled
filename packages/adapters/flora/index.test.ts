import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { authorsOf } from './authors.ts';
import { adapter } from './index.ts';

const item = {
  name: 'flora.csv',
  url: 'https://zenodo.org/records/24477135',
  // Quotes from the papers are blank here, because they belong to the papers.
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/flora.csv'), 'utf8'),
  context: { commit: '24477135' },
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',uninformative,', ',inconclusive,') },
});

const records = readItem(adapter, item);
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`There is no ${id}`);
  return emitFacts(adapter, record);
}
const checksOf = (id: string) =>
  factsOf(id)
    .assertions.filter(({ dimension }) => dimension !== 'claimed')
    .map(({ dimension, value, actor_id }) => [dimension, value, actor_id]);

describe('flora', () => {
  it('reads a paper as a finding, and each repeat as a check by its own authors', () => {
    expect(factsOf('10.1177/0956797611432497')).toMatchObject({
      statements: [{ kind: 'natural', body: expect.stringContaining('Banerjee et al. (2012)') }],
      claims: [{ claimed_at: '2012', actor_ids: ['study-10-1177-0956797611432497'] }],
      assertions: [{ dimension: 'claimed' }, { dimension: 'replicated', value: 'failed' }],
      refs: [{ scheme: 'doi' }, { scheme: 'openalex' }],
    });
  });

  it('keeps new data apart from the same data', () => {
    expect(checksOf('10.1086/669122').map(([dimension, value]) => [dimension, value])).toEqual([
      ['replicated', 'failed'],
      ['reproduced', 'partial'],
    ]);
  });

  it('makes one study of the tries that one report holds', () => {
    const facts = factsOf('10.2307/1128199');
    expect(facts.evidence.filter(({ key }) => key !== 'paper')).toHaveLength(3);
    const steuer = facts.actors.find(({ name }) => name.startsWith('Steuer'));
    expect(checksOf('10.2307/1128199').filter(([, , actor]) => actor === steuer?.id)).toEqual([
      ['replicated', 'partial', steuer?.id],
    ]);
  });

  it('draws nothing from a repeat without a clear result, and still lists it', () => {
    const facts = factsOf('10.1016/0010-0285(72)90003-5');
    expect(facts.assertions).toHaveLength(1);
    expect(facts.evidence[1]?.details_json).toMatchObject({ result: null, words: 'uninformative' });
    expect(checksOf('10.31234/osf.io/e3kcw')).toEqual([]);
  });

  it('says which part a study found where that could mislead', () => {
    const body = [
      'id,type,title_o,doi_o,title_r,doi_r,outcome',
      'FLORA-002252,replication,Power Posing,10.1/a,Assessing the Robustness,10.1/b,mixed',
    ].join('\n');
    const [record] = readItem(adapter, { ...item, body });
    if (!record) throw new Error('There is no record');
    const [, repeat] = emitFacts(adapter, record).evidence;
    expect(repeat?.details_json).toMatchObject({
      result: 'partial',
      got: expect.stringMatching(/how powerful people felt, and none on hormones/),
    });
  });

  it('says whether a repeat shares an author with the paper, and when that is not known', () => {
    const shares = (id: string) => factsOf(id).evidence[1]?.details_json.shares_authors;
    expect(shares('10.1073/pnas.1209746109')).toBe(true);
    expect(shares('10.1177/0956797611432497')).toBe(false);
    expect(shares('10.1093/hmg/ddp542')).toBeNull();
  });

  it('leaves the word "retracted" out of a title, because that is a status', () => {
    expect(records.find((each) => each.native_id === '10.1126/science.abh4340')?.title).toMatch(
      /^In vivo/,
    );
  });

  it('reads what kind of study it is from a report of SCORE that is named like a file', () => {
    const body = [
      'id,title_o,doi_o,title_r',
      'FLORA-1,A paper,10.1/a,de Langhe_JournConsRes_2014_RJb - Ludvig - New Data Replication - 6m4k',
      'FLORA-2,A paper,10.1/a,Awe - and humility - a repeat - in Japan',
    ].join('\n');
    const [record] = readItem(adapter, { ...item, body });
    expect(record?.fields.repeats).toMatchObject([
      { title: 'New Data Replication, SCORE project' },
      { title: 'Awe - and humility - a repeat - in Japan' },
    ]);
  });

  it('knows a paper without a DOI by its number in OpenAlex or here', () => {
    const others = records.filter((each) => !each.native_id.startsWith('10.'));
    expect(others.map((each) => each.native_id)).toEqual(['W2274935972', 'FLORA-000075']);
  });

  it('asks Zenodo for the newest version, and only for what its robots.txt allows', async () => {
    const asked: string[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(url);
        const page = '<link rel="canonical" href="https://zenodo.org/records/24477135">';
        return { status: 200, body: asked.length === 1 ? page : item.body, etag: null };
      },
    };
    const items = [];
    const context = { http, repoRoot: '', known: () => [], asked: () => [] };
    for await (const each of adapter.fetch(context)) items.push(each);
    expect(items).toEqual([item]);
    expect(asked).toEqual([
      'https://zenodo.org/records/24461022',
      'https://zenodo.org/api/records/24477135/files/flora.csv/content',
    ]);
  });
});

describe('names of authors', () => {
  it.each([
    ['author = {Bem, Daryl J.}', 'Bem'],
    ['author={Tversky, Amos and Shafir, Eldar}', 'Tversky and Shafir'],
    ['author={J{\\"a}ger, Adolf Otto}', 'Jäger'],
    ['author = {{Wasik, B H} and {Billings, D C}}', 'Wasik and Billings'],
    ['author = {{Bri Luis [SCORE]} and Fox, Nick and Miske, Olivia}', 'Bri Luis et al.'],
    ['author = {HULSTIJN, JAN H. and O’DONNELL, C.}', 'Hulstijn and O’Donnell'],
    ['author = {van de Ven, Niels}', 'van de Ven'],
  ])('%s', (bibtex, expected) => {
    expect(authorsOf(bibtex, '')).toBe(expected);
  });

  it('come from the reference when there is nothing better', () => {
    expect(authorsOf(null, 'Bem, D. J., & Hogg, T. (2011). A title.')).toBe('Bem and Hogg');
    expect(authorsOf(null, '(Ed.). (2009). The Impact of Shocks.')).toBe('Authors not listed');
  });
});
