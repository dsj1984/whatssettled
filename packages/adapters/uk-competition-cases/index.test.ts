import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, companiesIn } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://www.gov.uk/api/search.json',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/page.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const having = (outcome: string | null, kind = 'merger') => {
  const record = records.find(({ fields }) => fields.outcome === outcome && fields.kind === kind);
  if (!record) throw new Error(`No ${kind} has ${outcome}`);
  return record;
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    body: item.body.replaceAll('"mergers-phase-1-clearance"', '"mergers-phase-9"'),
  },
});

it('asks whether a merger harms competition, and gives the word of the authority', () => {
  const record = records.find(({ native_id }) => native_id.startsWith('ebay-inc-motors'));
  if (!record) throw new Error('The merger is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'uk-competition-case:ebay-inc-motors-co-uk-limited-merger-inquiry',
      title:
        'Would a merger of eBay Inc and Motors.co.uk Limited harm competition in the UK in 2018?',
      subfields: ['1403'],
    },
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'Phase 1 clearance',
        asserted_at: '2019-03-08',
      },
    ],
  });
});

it('keeps a case open until it is decided', () => {
  for (const kind of ['merger', 'consumer'])
    expect(emitFacts(adapter, having(null, kind)).positions[0]?.value).toBe('stated_open');
  expect(having(null, 'consumer').title).toMatch(/^How will the UK consumer case .+ end\?$/);
});

it('leaves out a merger whose case is only open for what comes after the decision', () => {
  expect(item.body).toContain('Barratt / Redrow');
  expect(records.map(({ title }) => title).join()).not.toContain('Barratt');
});

it('leaves out cases that nobody decided', () => {
  const words = records.map(({ fields }) => fields.outcome);
  expect(words).not.toContain('mergers-phase-1-referral');
  expect(words).not.toContain('mergers-phase-1-found-not-to-qualify');
});

it.each([
  ['Just Eat / Hungryhouse merger inquiry', 'Just Eat and Hungryhouse'],
  ['Danisco A/S / Rhodia SA', 'Danisco A/S and Rhodia SA'],
  ['Hanson/Marshalls merger inquiry (CC)', 'Hanson and Marshalls'],
  ['Completed acquisition by one company', null],
])('reads the companies in %j', (title, companies) => expect(companiesIn(title)).toBe(companies));
