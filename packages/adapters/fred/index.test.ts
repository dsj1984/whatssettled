import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'fred.csv',
  url: 'https://zenodo.org/records/24475962',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/fred.csv'), 'utf8'),
  context: { commit: '24475962' },
};

// It has no status words that we read.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

const read = (description: string, title = 'A title') =>
  readItem(adapter, {
    ...item,
    body: `doi_o,title_o,description\n10.1/A,${title},"${description}"`,
  }).map((record) => emitFacts(adapter, record).statements[0]?.body);

describe('fred', () => {
  it('says what a paper found in whole sentences', () => {
    expect(read('people who own a thing ask more for it')).toEqual([
      'People who own a thing ask more for it.',
    ]);
  });

  it('leaves out notes about the repeat study', () => {
    expect(read('the larger the secret, the steeper a hill seemed (replication sample 1)')).toEqual(
      ['The larger the secret, the steeper a hill seemed.'],
    );
    expect(read('The replication tested whether metaphors shape thinking')).toEqual([]);
    expect(read('SCORE component 895g; individual completed report')).toEqual([]);
  });

  it('leaves out a label, and a title that says nothing new', () => {
    expect(read('interaction')).toEqual([]);
    expect(read('Syntax-induced pattern deafness', 'Syntax-induced pattern deafness')).toEqual([]);
  });
});
