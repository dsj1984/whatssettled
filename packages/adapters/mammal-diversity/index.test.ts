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
    body: item.body.replace(/^(Giraffa_reticulata,.*),0,([^,]*,){4}[^,]*$/m, '$1,2,NA,1,NA,NA,1'),
  },
});

describe('mammal-diversity', () => {
  it('keeps only species whose standing is or was in question', () => {
    expect(find('Giraffa reticulata')).toBeDefined();
    expect(find('Panthera leo')).toBeUndefined();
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
    expect(facts.positions[0]?.value).toMatch(/^(?:confirmed|disputed)$/);
    expect(facts.refs.filter((ref) => ref.relation === 'cites').length).toBeGreaterThan(0);
  });
});
