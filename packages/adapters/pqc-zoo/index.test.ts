import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const DIR = path.join(import.meta.dirname, 'fixtures');
const item = (name: string, change = (body: string) => body) => ({
  name: `data/${name}.yaml`,
  url: `https://github.com/PQShield/nist-sigs-zoo/blob/abc/data/${name}.yaml`,
  body: change(readFileSync(path.join(DIR, `${name}.yaml`), 'utf8')),
  context: { commit: 'abc' },
});
const names = ['schemes', 'kems'].flatMap((folder) =>
  readdirSync(path.join(DIR, folder)).map((file) => `${folder}/${path.basename(file, '.yaml')}`),
);

// Its flags are notes or `false`, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: names.map((n) => item(n)), unknownStatus: null });

function read(name: string, change?: (body: string) => string) {
  const [record] = readItem(adapter, item(name, change));
  if (!record) throw new Error(`${name} gave no record`);
  const facts = emitFacts(adapter, record);
  return { record, facts, position: facts.positions[0] };
}

describe('pqc-zoo', () => {
  it.each([
    ['schemes/3WISE', 'broken', 'broken'],
    ['schemes/MAYO', 'partly_broken', 'broken for 4 of 34 parameter sets'],
    ['schemes/Biscuit', 'attack_reported', 'security warning'],
    ['schemes/RSA', 'quantum_broken', 'not safe against quantum computers'],
    ['schemes/COMPASS-SIG', 'flaws_reported', 'findings about the submitted code'],
    ['schemes/CROSS', 'no_attack_listed', 'no security flag'],
  ])('reads %s as %s', (name, value, original_word) => {
    expect(read(name).position).toMatchObject({ tier: 'security', value, original_word });
  });

  it('reads the newest version of a scheme, wherever it stands in the file', () => {
    const { version, broken } = read('schemes/AIMer').record.fields;
    expect({ version, broken }).toEqual({ version: 'v3.0', broken: 'no' });
  });

  it('joins a candidate of the Chinese competition by its number, and others by name', () => {
    expect(read('schemes/CEDRUS-alpha').facts.page?.key).toBe('ngcc:sign-04');
    expect(read('schemes/SLH-DSA').facts.page?.key).toBe('scheme:slh-dsa');
  });

  it('keeps the links of a note and none of its words', () => {
    const secret = 'Words under a share-alike license';
    const { record } = read('schemes/MAYO', (body) => body.replace('Note left out', secret));
    expect(JSON.stringify(record)).not.toContain(secret);
    expect(record.fields.papers).not.toEqual([]);
  });

  it('links to the page that the site itself makes', () => {
    expect(read('kems/Aigis-Enc-plus').record.url).toBe(
      'https://pqshield.github.io/nist-sigs-zoo/schemes/aigis-enc-plus/',
    );
  });
});
