import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The real page, cut to what is read.
const item = {
  name: 'toolkit',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/toolkit.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const verdictOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record).positions[0]?.value;
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('large reductions', 'huge reductions') },
});

it('weighs what an approach does by how good the evidence is', () => {
  expect(verdictOf('focused-deterrence')).toBe('confirmed');
  expect(verdictOf('mentoring-2')).toBe('candidate');
  expect(verdictOf('nutrition-programmes')).toBe('stated_open');
  expect(verdictOf('boot-camps')).toBe('not_replicated');
  expect(verdictOf('street-lighting')).toBe('not_replicated');
  expect(verdictOf('knife-surrender-schemes')).toBe('stated_open');
});
