import { expect, it } from 'vitest';
import { moreClasses, placesOfCode } from './subjects.ts';

const leaves = (code: string) => placesOfCode(code).map(({ rows }) => rows.at(-1)?.id);

it('files probability and statistics in mathematics first, and in their own field too', () => {
  expect(leaves('msc:60')).toEqual(['mathematics/probability', 'statistics/probability']);
  expect(leaves('msc:62')).toEqual(['mathematics/statistics', 'statistics/statistical-theory']);
  for (const code of ['msc:60', 'msc:62'])
    expect(new Set(placesOfCode(code).map(({ tier }) => tier))).toEqual(new Set(['formal']));
});

it('files theoretical computer science in mathematics first, and in computer science too', () => {
  const both = ['mathematics/computer-science', 'computer-science/theory'];
  expect(leaves('msc:68')).toEqual(both);
  expect(leaves('2614')).toEqual(both);
  expect(leaves('2613')).toEqual(leaves('msc:62'));
  expect(new Set(placesOfCode('msc:68').map(({ tier }) => tier))).toEqual(new Set(['formal']));
  expect(leaves('msc:11')).toEqual(['mathematics/number-theory']);
});

it('files operations research in mathematics first, and with the science of decisions too', () => {
  expect(leaves('msc:90')).toEqual([
    'mathematics/operations-research',
    'decision-sciences/optimization',
  ]);
  expect(new Set(placesOfCode('msc:90').map(({ tier }) => tier))).toEqual(new Set(['formal']));
});

it('files questions of cognitive neuroscience beside the papers, which are in psychology', () => {
  expect(leaves('2805')).toEqual([
    'neuroscience/cognitive-neuroscience',
    'psychology/memory-and-perception',
  ]);
});

const added = (code: string, title: string) =>
  moreClasses(placesOfCode(code), title).map(({ rows }) => rows.at(-1)?.id);

it.each([
  ['msc:53', 'Uniqueness of rotating black holes', ['mathematics/relativity-and-gravitation']],
  ['msc:28', "Harnack's theorem", ['mathematics/potential-theory']],
  ['msc:11', "Harnack's theorem and more", []],
  ['msc:11', 'Fourier transforms', ['mathematics/integral-transforms']],
  ['msc:44', 'Fourier transforms', []],
])('adds the class of mathematics that a title names, to %s: "%s"', (code, title, ids) => {
  expect(added(code, title)).toEqual(ids);
});

it('adds a class only to what is in mathematics', () => {
  expect(added('3103', 'Do black holes evaporate?')).toEqual([]);
});
