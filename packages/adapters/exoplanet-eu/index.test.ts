import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'planets.csv',
  url: adapter.manifest.homeUrl,
  // Only the columns that the adapter reads have values here.
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/planets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',Retracted,', ',Doubted,') },
});

const records = readItem(adapter, item);
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`There is no ${id}`);
  return emitFacts(adapter, record);
}

describe('exoplanet-eu', () => {
  it('opens a page for a planet that no other catalog has, unless it is only a candidate', () => {
    expect(factsOf('51 Peg b').page?.opens).toBe('alone');
    const candidate = records.find((each) => each.fields.status === 'Candidate');
    if (!candidate) throw new Error('No candidate');
    expect(emitFacts(adapter, candidate).page?.opens).toBe(false);
    expect(factsOf('GJ 581 g').page?.opens).toBe('alone');
  });

  it('opens none for a brown dwarf or something without a star, which it calls confirmed too', () => {
    const [head = '', ...rows] = item.body.split('\n');
    const planet = rows.find((row) => row.startsWith('51 Peg b,')) ?? '';
    const opensWith = (row: string) => {
      const [record] = readItem(adapter, { ...item, body: [head, row].join('\n') });
      if (!record) throw new Error('No record');
      return emitFacts(adapter, record).page?.opens;
    };
    expect(opensWith(planet.replace('Confirmed,', 'Confirmed,12'))).toBe('alone');
    expect(opensWith(planet.replace('Confirmed,', 'Confirmed,45'))).toBe(false);
    expect(opensWith(planet.replace(',51 Peg,', ',,'))).toBe(false);
  });

  it('takes "Retracted" as said of the planet, and shows the word', () => {
    expect(factsOf('Kepler-289 d').positions).toMatchObject([
      { value: 'refuted', original_word: 'Retracted' },
    ]);
  });

  it('leaves out a retracted entry that repeats the name of a planet that stands', () => {
    const [head = '', ...rows] = item.body.split('\n');
    const right = rows.find((row) => row.startsWith('51 Peg b,')) ?? '';
    const wrong = right.replace('51 Peg b,Confirmed', '51Peg b,Retracted');
    const body = [head, right, wrong].join('\n');
    const read = readItem(adapter, { ...item, body });
    expect(read.map((each) => each.native_id)).toEqual(['51 Peg b']);
  });

  it('knows a planet by the other names of its star', () => {
    expect(factsOf('mu Ara c').page?.also).toContain('exoplanet:hd160691 c');
    expect(factsOf('WASP-2 Ab').page).toMatchObject({
      key: 'exoplanet:wasp-2/a b',
      also: expect.arrayContaining(['exoplanet:wasp-2 b']),
    });
  });

  it('knows a planet of the second star by the plain name, unless the first star has one too', () => {
    expect(factsOf('HAT-P-1 Bb').page?.also).toContain('exoplanet:hat-p-1 b');
    expect(factsOf('55 Cnc Bb').page?.also).not.toContain('exoplanet:55cnc b');
    expect(factsOf('55 Cnc Ab').page?.also).toContain('exoplanet:55cnc b');
  });

  it('knows a star by the name it had as a planet, unless that is another planet', () => {
    expect(factsOf('Kepler-699 B').page?.also).toContain('exoplanet:kepler-699 b');
    expect(factsOf('K2-38 B').page?.also).not.toContain('exoplanet:k2-38 b');
  });

  it('gives no other name to a planet of two stars when one of them could be meant', () => {
    expect(factsOf('Luhman 16 (AB)b').page).toMatchObject({
      key: 'exoplanet:luhman16/ab b',
      also: [],
    });
    expect(factsOf('HW Vir (AB)b').page?.also).toContain('exoplanet:hwvir b');
  });

  it('gives up a name that two entries share', () => {
    // The entry of HD 167665 b names HD 168443 too, by mistake.
    expect(factsOf('HD 167665 b').page?.also).not.toContain('exoplanet:hd168443 b');
    expect(factsOf('HD 168443 b').page?.key).toBe('exoplanet:hd168443 b');
    expect(factsOf('K2-38 B').page?.key).not.toBe(factsOf('K2-38 b').page?.key);
  });

  it('leaves out comets, moons and visitors', () => {
    expect(records.filter((each) => each.native_id.startsWith('Exo'))).toEqual([]);
  });
});
