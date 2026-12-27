import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { answersOf, asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'diseases.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/medlineplus/results/diseases.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/diseases.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"No cure yet"', '"Doubtful"') },
  complete: true,
});

const records = readItem(adapter, item);
const pages = records.map((record) => emitFacts(adapter, record));
const pageOf = (title: string) => {
  const found = pages.find(({ page }) => page?.title === title);
  if (!found) throw new Error(`${title} is missing`);
  return found;
};

/** The quote behind each answer of a disease. */
const quotesOf = (fields: Record<string, unknown>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(fields).flatMap(([question, said]) =>
      said && typeof said === 'object' && 'quote' in said ? [[question, String(said.quote)]] : [],
    ),
  );

it.each([
  ['Can smallpox be cured?', 'solved_unspecified'],
  ['Can tuberculosis be cured?', 'confirmed'],
  ['Can malaria be cured?', 'confirmed'],
  ['Can sickle cell disease be cured?', 'mixed'],
  ['Can pancreatic cancer be cured?', 'mixed'],
  ['Can lung cancer be cured?', 'mixed'],
  ['Can dementia be cured?', 'mixed'],
  ['Can cystic fibrosis be cured?', 'stated_open'],
  ['Can type 1 diabetes be cured?', 'stated_open'],
  ['Can heart failure be cured?', 'stated_open'],
  ['Can HIV infection be cured?', 'stated_open'],
  ['Can amyotrophic lateral sclerosis be cured?', 'stated_open'],
  ['Can the flu be cured?', 'candidate'],
  ['Can chikungunya be cured?', 'candidate'],
  ['Can acne be cured?', 'reported'],
])('%s %s', (title, value) => {
  expect(pageOf(title).positions).toMatchObject([{ value }]);
});

it('answers the same questions for each disease, with the words of a source', () => {
  const { page, statements } = pageOf('Can cystic fibrosis be cured?');
  expect(page?.key).toBe('disease:mondo-0009061');
  expect(answersOf(statements[0]?.context_json ?? {})).toMatchObject([
    { question: 'Is the cause known?', kind: 'yes', quote: expect.stringMatching(/inherited/) },
    { question: 'Can it be prevented?', kind: 'unknown' },
    { question: 'Can it be treated?', kind: 'yes' },
    { question: 'Can it be cured?', kind: 'no', quote: expect.stringMatching(/^There is no cure/) },
  ]);
});

it('never says "No cure yet" where the source speaks of some patients only', () => {
  const hedged = records.filter(
    ({ fields }) =>
      fields.verdict === 'No cure yet' &&
      /\b(most|usually|often|rarely|sometimes|might not|may not)\b.*\bcur/i.test(
        quotesOf(fields).cure ?? '',
      ),
  );
  expect(hedged.map(({ native_id }) => native_id)).toEqual([]);
});

it('quotes whole sentences', () => {
  const cut = records.flatMap(({ native_id, fields }) =>
    Object.entries(quotesOf(fields))
      // An abbreviated name, such as "H. pylori", is not the end of a sentence.
      .filter(
        ([, quote]) => !/^[A-Z[]/.test(quote) || !/[.!?]$/.test(quote) || / [CEH]\.$/.test(quote),
      )
      .map(([question]) => `${native_id} ${question}`),
  );
  expect(cut).toEqual([]);
});

it('has one page for each disease, in a subject we have, and none about what to take', () => {
  expect(new Set(pages.map(({ page }) => page?.key)).size).toBe(records.length);
  expect(new Set(pages.map(({ page }) => page?.title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(title ?? ''), native_id).toBe(false);
  }
});
