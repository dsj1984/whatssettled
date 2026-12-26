import { describe, expect, it } from 'vitest';
import { titleKey, withoutDuplicates } from './duplicates.ts';
import type { Entry } from './entries.ts';

interface Page {
  title: string;
  value?: string;
  subfield?: string;
  doi?: string;
}

/** The one record of a page, with only what the rules look at. */
function page(
  sourceId: string,
  { title, value = 'confirmed', subfield = '2739', doi }: Page,
): Entry[] {
  const url = doi ? `https://doi.org/${doi}` : `https://example.org/${sourceId}`;
  const facts = {
    page: { key: `${sourceId}:${title}`, title, subfields: [subfield], opens: true, agrees: {} },
    refs: [],
    positions: [{ value, source_url: url }],
  };
  return [{ id: sourceId, sourceId, record: { url }, facts } as unknown as Entry];
}

/** How many pages are left. The first `old` of them had a number before. */
function left(pages: Entry[][], old = 0): number {
  const numberOf = (group: readonly Entry[]) => {
    const place = pages.findIndex(([first]) => first === group[0]);
    return place < old ? place + 1 : null;
  };
  return withoutDuplicates(pages, numberOf).groups.length;
}

describe('titles', () => {
  it.each([
    ['Hales–Jewett theorem', 'The Hales-Jewett Theorem'],
    ['Vitali covering theorem', 'Vitali covering theorems'],
    ['Does topiramate prevent migraine?', 'Does topiramate prevent migraines'],
  ])('%s is %s', (a, b) => {
    expect(titleKey(a)).toBe(titleKey(b));
  });

  it.each([
    ['Does sleep cause stress?', 'Does stress cause sleep?'],
    ['Is x + 1 prime?', 'Is x - 1 prime?'],
    ['Do prices move from cities to towns?', 'Do prices move to cities from towns?'],
    ['Does vitamin B6 help?', 'Does vitamin B12 help?'],
    ['Does it help?', 'Does it not help?'],
  ])('%s is not %s', (a, b) => {
    expect(titleKey(a)).not.toBe(titleKey(b));
  });
});

describe('short names', () => {
  it('mean the same within one science only', () => {
    const cell = { title: 'Cell', subfield: '1307' };
    expect(left([page('a', cell), page('b', cell)])).toBe(1);
    expect(left([page('a', cell), page('b', { ...cell, subfield: '2505' })])).toBe(2);
  });

  it('do not join a settled matter with an open question', () => {
    const name = { title: 'Fourier transforms of convolutions', subfield: 'msc:42' };
    const proved = page('a', { ...name, value: 'proved' });
    expect(left([proved, page('b', { ...name, value: 'open' })])).toBe(2);
    expect(left([proved, page('b', { ...name, value: 'stated_open' })])).toBe(2);
    expect(left([proved, page('b', { ...name, value: 'proved' })])).toBe(1);
  });
});

describe('a page about a file of a library', () => {
  const name = { subfield: 'msc:60', value: 'proved' };
  const topic = page('mathlib-topics', { ...name, title: "Markov's inequality" });

  it('gives way to the theorem that the same library lists, and adds nothing to it', () => {
    const theorem = page('mathlib', { ...name, title: 'Markov’s inequality' });
    const { groups, repeats } = withoutDuplicates([topic, theorem], () => null);
    expect(groups).toEqual([theorem]);
    expect(repeats.get(theorem)).toEqual(topic);
  });

  it('stays when only another list has a theorem of that name', () => {
    expect(left([topic, page('theorems', { ...name, title: "Markov's inequality" })])).toBe(2);
  });
});

describe('two lists that took one question from one paper', () => {
  it('count as one voice', () => {
    const asked = {
      title: 'How long do surface charges remain on a surface?',
      value: 'stated_open',
      doi: '10.1000/charges',
    };
    const [a, b] = [page('a', asked), page('b', asked)];
    const { groups, repeats } = withoutDuplicates([a, b], () => null);
    expect(groups).toEqual([a]);
    expect(repeats.get(a)).toEqual(b);
  });
});

describe('the same paper in two sources', () => {
  const doi = '10.1000/review';
  const first = page('a', { title: 'Do low emission zones clean the air?', doi });
  const copy = page('b', { title: 'Is city air cleaner where old trucks are banned?', doi });

  it('keeps a new page with a verdict back', () => {
    expect(left([first, copy], 1)).toBe(1);
    expect(left([first, copy])).toBe(1);
  });

  it('never takes down a page that is public', () => {
    expect(left([first, copy], 2)).toBe(2);
  });

  it('lets each source ask questions of its own from it', () => {
    const open = { value: 'stated_open', doi };
    const one = page('a', { title: 'How long do charges stay on a surface?', ...open });
    const other = page('b', { title: 'Which salts slow the drops down most?', ...open });
    const similar = page('b', { title: 'How long do charges stay on the surface?', ...open });
    expect(left([one, other], 1)).toBe(2);
    expect(left([one, similar], 1)).toBe(1);
  });

  it('leaves two results of one source alone', () => {
    expect(left([first, page('a', { title: 'Do they cut traffic?', doi })], 1)).toBe(2);
  });
});
