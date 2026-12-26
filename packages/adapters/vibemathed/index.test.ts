import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'dataset',
  url: 'https://vibemathed.com/api/dataset',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/dataset.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"lean-verified"', '"read-by-an-oracle"') },
});

it('gives a verified result a page', () => {
  expect(factsOf('teschner-s-bondage-number-conjecture')).toMatchObject({
    page: { key: 'vibemathed:teschner-s-bondage-number-conjecture', subfields: ['msc:05'] },
    statements: [{ body: null }],
    positions: [
      {
        value: 'disproved',
        original_word: 'resolved, disproved, site-confirmed',
        asserted_at: '2026-08-10',
      },
    ],
  });
});

it('adds to the pages of problems that others list', () => {
  const erdos = factsOf('erdos-387-binomial-divisors');
  expect(erdos.page).toBeNull();
  expect(erdos.refs).toEqual([{ scheme: 'erdos', value: '387', relation: 'same' }]);
  // Joined by `curation/matches.yaml`.
  expect(factsOf('riemann-hypothesis').page).toBeNull();
  expect(factsOf('kourovka-19-25-totient-sums').page).toBeNull();
  expect(factsOf('kourovka-3-46-locally-soluble').page?.key).toBe('kourovka:3.46');
});

it('gives no direction to a solved problem of Erdős', () => {
  const values = records
    .filter(({ fields }) => fields.erdos && fields.result === 'proved')
    .map(({ native_id }) => factsOf(native_id).positions[0]?.value);
  expect(new Set(values)).toEqual(new Set(['solved_unspecified']));
});

it('counts a claim that settles nothing, and takes no status from it', () => {
  const claims = records.filter(({ native_id }) => /:(?:unchecked|claim)$/.test(native_id));
  expect(claims.length).toBeGreaterThan(0);
  for (const { native_id, fields } of claims) {
    expect(Object.keys(fields)).toEqual(['checked', 'claimed_on', 'group', 'release']);
    const facts = factsOf(native_id);
    expect(facts.page).toBeNull();
    expect([...facts.statements, ...facts.positions, ...facts.refs]).toEqual([]);
  }
});

it('gives a status only to whole results that somebody else has checked', () => {
  const { problems } = JSON.parse(item.body) as {
    problems: { slug: string; resolution: string; verification: string }[];
  };
  const read = new Set(records.map(({ native_id }) => native_id));
  for (const { slug, resolution, verification } of problems) {
    const isWhole = resolution === 'resolved' && !/unreviewed|lean-checked/.test(verification);
    if (!isWhole) expect(read.has(slug), slug).toBe(false);
  }
  expect(read.has('ame-states-five-open-cases')).toBe(false);
  expect(read.has('erdos-sos-pairwise-sums-5-8')).toBe(false);
});
