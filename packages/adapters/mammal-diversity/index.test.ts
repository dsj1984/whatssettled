import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'MDD_v2.5_6904species.csv',
  url: 'https://zenodo.org/records/21654811',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/mammals.csv'), 'utf8'),
  context: { commit: '21654811' },
};
const records = readItem(adapter, item);
const find = (name: string) => records.find((record) => record.fields.name === name);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    body: item.body.replace(/,[01](,[^,\n]*,[01],\w+,[^,\n]*,[01])$/m, ',2$1'),
  },
});

describe('mammal-diversity', () => {
  it('reads species in question and those that nobody doubts', () => {
    const verdictOn = (name: string) => {
      const record = find(name);
      return record && emitFacts(adapter, record).positions[0]?.value;
    };
    expect(verdictOn('Giraffa reticulata')).toBeDefined();
    expect(verdictOn('Panthera leo')).toBe('confirmed');
  });

  it('leaves out two species that share author, year, family and last word', () => {
    expect(find('Callosciurus caniceps')).toBeUndefined();
    expect(find('Petaurista caniceps')).toBeUndefined();
  });

  it('asks a question that a reader understands, and cites the papers behind the note', () => {
    const record = find('Canis rufus');
    if (!record) throw new Error('The red wolf is missing');
    const facts = emitFacts(adapter, record);
    expect(facts.page?.title).toBe('Is the Red Wolf a species of its own?');
    expect(facts.positions[0]?.value).toMatch(/^(?:confirmed|reported)$/);
    expect(JSON.stringify(facts.statements[0]?.context_json)).toContain('https://doi.org/10.');
  });
});
