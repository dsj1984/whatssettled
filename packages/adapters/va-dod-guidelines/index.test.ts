import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/va-dod-guidelines/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const [first] = items;
if (!first) throw new Error('No guideline was copied');
const records = items.flatMap((item) => readItem(adapter, item));

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...first, body: first.body.replaceAll('"Weak for"', '"Perhaps"') },
  complete: true,
});

const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('settles a question only where the panel calls its advice strong', () => {
  const said = (id: string) => factsOf(id).positions[0]?.value;
  expect(said('ptsd-19')).toBe('not_replicated');
  expect(said('ckd-15')).toBe('confirmed');
  expect(said('asthma-3')).toBe('candidate');
  expect(said('lbp-25')).toBe('disputed');
  expect(said('asthma-4')).toBe('stated_open');
});

it('reads the direction that the sentence itself gives', () => {
  for (const { native_id, fields } of records) {
    const text = String(fields.text);
    const strength = String(fields.strength);
    if (strength.startsWith('Neither')) expect(text, native_id).toMatch(/evidence|consensus/i);
    else if (strength.endsWith('against')) expect(text, native_id).toMatch(/\bagainst\b/);
    else expect(text, native_id).not.toMatch(/(?:suggest|recommend) against/);
  }
});

it('asks each question once, in a subject we have, and never about an amount', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(title ?? ''), native_id).toBe(false);
  }
});
