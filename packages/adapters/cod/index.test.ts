import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'structures-0.json',
  url: 'https://www.crystallography.net/cod/optimade/v1/structures',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/structures.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"retracted"', '"withdrawn by COD"') },
});

const read = (doi: string) => {
  const record = readItem(adapter, item).find((each) => each.native_id === doi);
  if (!record) throw new Error(`no entry about ${doi}`);
  return { record, facts: emitFacts(adapter, record) };
};

describe('cod', () => {
  it('gives a withdrawn structure a page of its own, known by the DOI of its paper', () => {
    const { record, facts } = read('10.1103/physrevlett.125.016001');
    expect(facts.page).toMatchObject({
      key: 'paper:10.1103/physrevlett.125.016001',
      title: 'Pentadiamond: A hard carbon allotrope of a pentagonal network of sp2 and sp3 C atoms',
      subfields: ['1604'],
    });
    expect(facts.claims[0]?.actor_ids).toHaveLength(1);
    expect(facts.actors[0]?.name).toBe('Fujii et al. (2020)');
    expect(facts.positions).toMatchObject([
      { value: 'retracted', original_word: 'retracted', source_url: record.url },
    ]);
  });

  it('files a structure with a metal under inorganic chemistry, and one without under organic', () => {
    expect(read('10.1107/s1600536804028296').facts.page?.subfields).toEqual(['1604']);
    const organic = readItem(adapter, item).filter(
      (record) => emitFacts(adapter, record).page?.subfields[0] === '1605',
    );
    expect(organic.length).toBeGreaterThan(0);
    for (const { fields } of organic) expect(fields.elements).toContain('C');
  });

  it('leaves the marks of chemical names out of titles', () => {
    for (const record of readItem(adapter, item))
      expect(record.title).not.toMatch(/[~^\\<>]|\{[+-]\}/);
  });

  it('reads every page of the list', async () => {
    const page = (total: number) => JSON.stringify({ data: [], meta: { data_returned: total } });
    const asked: string[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(new URL(url).searchParams.get('page_offset') ?? '');
        return { status: 200, body: page(151), etag: null };
      },
    };
    for await (const _ of adapter.fetch({ http, repoRoot: '', known: () => [], asked: () => [] }));
    expect(asked).toEqual(['0', '100']);
  });
});
