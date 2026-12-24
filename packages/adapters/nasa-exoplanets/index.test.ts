import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';
import { readRemoved } from './removed.ts';

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');
const removed = fixture('removed.html.txt');
const item = {
  name: 'planets.csv',
  url: adapter.manifest.homeUrl,
  body: fixture('planets.csv'),
  context: { papers: fixture('papers.csv'), removed },
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',b,0,', ',b,2,') },
});

const records = readItem(adapter, item);
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`There is no ${id}`);
  return emitFacts(adapter, record);
}

describe('nasa-exoplanets', () => {
  it('gives a confirmed planet a page with the names of its star', () => {
    const facts = factsOf('HD 209458 b');
    expect(facts.page).toMatchObject({ key: 'exoplanet:hd209458 b', opens: true });
    expect(facts.page?.names).toContain('HIP 108859 b');
    expect(facts.positions).toMatchObject([{ value: 'confirmed', original_word: 'Confirmed' }]);
  });

  it('says when papers question a planet that is still listed as confirmed', () => {
    expect(factsOf('K2-18 c').positions).toMatchObject([
      { value: 'disputed', original_word: 'Confirmed, with Controversial Flag' },
    ]);
  });

  it('reads a planet that a later paper refuted, with the paper', () => {
    const facts = factsOf('HD 114762 b');
    expect(facts.positions).toMatchObject([
      { value: 'refuted', original_word: 'False Positive Planet' },
    ]);
    expect(facts.statements[0]?.context_json.facts).toContainEqual({
      name: 'Paper that refutes it',
      value: 'Kiefer 2019',
      url: expect.stringMatching(/^https:/),
    });
  });

  it('follows the table when a letter was given again to another planet', () => {
    expect(records.filter((each) => each.native_id === 'HD 99492 c')).toHaveLength(1);
    expect(factsOf('HD 99492 c').positions[0]?.value).toBe('confirmed');
  });
});

describe('the page of planets that were taken off the list', () => {
  const planets = readRemoved(removed);
  const named = (name: string) => planets.find(({ names }) => names[0] === name);

  it('splits lines that name more than one planet', () => {
    const names = planets.map((planet) => planet.names[0]);
    expect(names).toEqual(
      expect.arrayContaining(['HW Vir b', 'HW Vir c', 'K2-82 b', 'KOI-1288 b']),
    );
    expect(names).toEqual(expect.arrayContaining(['HD 85512 b', 'HD 114613 b', 'HD 102365 b']));
    expect(names.every((name) => name && !/[(),&]/.test(name))).toBe(true);
  });

  it('keeps other names, the page and the papers', () => {
    expect(named('HD 10700 e')).toEqual({
      names: ['HD 10700 e', 'tau Cet e'],
      page: '/overview/tau%20cet',
      status: 'False Positive Planet',
      papers: [
        { name: 'Figueira et al. 2025', url: expect.stringContaining('2025A%26A...700A.174F') },
      ],
    });
    expect(named('HD 74156 d')?.papers.map((paper) => paper.name)).toEqual([
      'Meschiari et al. 2010',
      'Wittenmeyer et al. 2009',
    ]);
    expect(named('KOI-205 b')?.papers[0]?.name).toBe('Díaz et al. 2013');
  });

  it('stops when a list is not where it was', () => {
    expect(() => readRemoved('<p>New layout</p>')).toThrow('no list called refuted');
  });
});
