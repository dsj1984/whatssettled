import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'lists.json',
  url: 'https://gwosc.org/eventapi/json/',
  // Masses and distances are left out, because the adapter does not read them.
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/lists.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"GWTC-5.0"', '"Third-party list"') },
});

const records = readItem(adapter, item);
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`There is no ${id}`);
  return emitFacts(adapter, record);
}
const detailsOf = (id: string) => factsOf(id).statements[0]?.context_json.facts;
function positionOf(id: string) {
  const [position] = factsOf(id).positions;
  return [position?.value, position?.original_word];
}

describe('gwosc', () => {
  it('takes an event as confirmed only at the highest odds the lists give', () => {
    expect(positionOf('GW251117_213833')).toEqual([
      'confirmed',
      expect.stringMatching(/^GWTC-6\.0, p_astro (?:0\.99|1)/),
    ]);
    expect(positionOf('GW250105_134047')).toEqual(['candidate', 'GWTC-5.0, p_astro 0.51']);
  });

  it('finds the odds in an older list when the newest one gives none', () => {
    expect(positionOf('GW150914')?.[0]).toBe('confirmed');
  });

  it('says when a new analysis left an event out', () => {
    expect(positionOf('GW190909_114149')?.[0]).toBe('candidate');
    expect(detailsOf('GW190909_114149')).toContainEqual({
      name: 'Note',
      value: 'On an earlier list, and left out after a new analysis',
    });
    expect(positionOf('151008')).toEqual(['candidate', 'GWTC-1-marginal']);
  });

  it('gives each event one page, with the day it came', () => {
    const [first] = records.filter((each) => each.native_id === 'GW170817');
    const facts = emitFacts(adapter, first as (typeof records)[number]);
    expect(facts.page?.key).toBe('gravitational-wave:gw170817');
    expect(facts.statements[0]?.context_json.facts).toEqual([
      { name: 'Day of the signal', value: '2017-08-17' },
      { name: 'Chance that it came from space', value: '99% or more' },
    ]);
  });

  it('asks for the lists of the detector teams, and no others', async () => {
    const asked: string[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(url.replace(item.url, ''));
        const index = { 'IAS-O3a': {}, GWTC: {}, 'GWTC-7.0': {} };
        return {
          status: 200,
          body: JSON.stringify(asked.length === 1 ? index : { events: {} }),
          etag: null,
        };
      },
    };
    const items = [];
    for await (const each of adapter.fetch({
      http,
      repoRoot: '',
      known: () => [],
      asked: () => [],
    }))
      items.push(each);
    expect(asked).toEqual(['', 'GWTC-7.0/']);
    expect(items[0]?.body).toBe('{"GWTC-7.0":{"events":{}}}');
  });
});
