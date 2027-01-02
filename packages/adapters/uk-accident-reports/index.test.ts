import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { causeIn } from './cause.ts';
import { adapter } from './index.ts';

// Some reports of each branch, as GOV.UK gave them on 2027-01-02.
const items = ['air', 'sea', 'rail'].map((branch) => ({
  name: `${branch}.json`,
  url: 'https://www.gov.uk/api/search.json',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${branch}.json`), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const having = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

// The search is asked for known kinds of reports only, so no other word can come.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('asks for the cause and answers in the words of the report', () => {
  expect(having('Derailment at Hatherley (2005): what caused it?')).toMatchObject({
    page: {
      key: 'uk-accident:rail-freight-train-derailment-at-hatherley-near-cheltenham-spa',
      subfields: ['3313'],
    },
    positions: [
      {
        value: 'confirmed',
        original_word: expect.stringMatching(/^The immediate cause of the derailment was /),
        asserted_at: null,
      },
    ],
  });
});

it('names what happened to an aircraft as the report does', () => {
  expect(
    having('Boeing 737-377, G-CELF, 2013: what caused the loss of power?').page?.subfields,
  ).toEqual(['2202']);
});

it('keeps an accident open when no cause was found, or only an early report is out', () => {
  for (const word of ['unknown', 'open']) {
    const some = records.filter(({ fields }) => fields.certainty === word);
    expect(some.length).toBeGreaterThan(0);
    for (const record of some)
      expect(emitFacts(adapter, record).positions[0]?.value).toBe('stated_open');
  }
});

describe('the sentence with the cause', () => {
  it.each([
    [
      'The fire was caused by a leak. The crew was brave.',
      'found',
      'The fire was caused by a leak.',
    ],
    [
      'The accident was probably caused by ice.',
      'likely',
      'The accident was probably caused by ice.',
    ],
    [
      'The cause of the accident could not be determined.',
      'unknown',
      'The cause of the accident could not be determined.',
    ],
  ])('reads %j', (text, certainty, cause) => expect(causeIn(text)).toEqual({ cause, certainty }));

  it.each([
    'The immediate cause of death was drowning.',
    'The accident was not caused by the weather.',
    'The skipper fought the fire, but was beaten back due to the smoke.',
    'It is unlikely that the accident was caused by illness.',
    'It was not possible to determine whether the incident resulted from wear.',
    'The incident was caused by two factors.',
    'Contributory causes of the accident were fatigue and haste.',
  ])('finds none in %j', (text) => expect(causeIn(text)).toBeNull());
});
