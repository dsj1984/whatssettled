import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'drugs.json',
  url: 'https://example.org/drugs.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/drugs.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"concern": "Most"', '"concern": "Some"') },
  complete: true,
});

it('takes less severe harm as harm, and an open cause as open', () => {
  const said = new Map(
    readItem(adapter, item).map((record) => [
      record.fields.concern,
      emitFacts(adapter, record).positions[0]?.value,
    ]),
  );
  expect(Object.fromEntries(said)).toEqual({
    Most: 'confirmed',
    Less: 'confirmed',
    No: 'not_replicated',
    Ambiguous: 'stated_open',
  });
});
