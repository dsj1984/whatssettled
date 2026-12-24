import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'lists.json',
  url: 'https://gwosc.org/eventapi/json/',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/lists.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"IAS-O3a"', '"IAS-O4"') },
});

describe('ias-gravitational-waves', () => {
  it('gives an event the same page as the detector teams do, with its own odds', () => {
    const record = readItem(adapter, item).find((each) => each.native_id === 'GW190929_012149');
    const facts = emitFacts(adapter, record as NonNullable<typeof record>);
    expect(facts.page?.key).toBe('gravitational-wave:gw190929_012149');
    expect(facts.positions).toMatchObject([
      {
        value: 'confirmed',
        original_word: 'IAS-O3a, p_astro 1',
      },
    ]);
  });
});
