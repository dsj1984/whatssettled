import { expect, it } from 'vitest';
import {
  growthOf,
  HEIGHT,
  inPercent,
  marksOf,
  scaleText,
  shareAt,
  since,
  topOf,
} from './growth.ts';

const history = { undated: 10, years: [0, 10, 30] };

it('reads the share at a year and between two', () => {
  expect([0, 1, 1.5, 2].map((since) => shareAt(history, since))).toEqual([10, 20, 30, 40]);
});

it('gives charts that share a scale a round top above them all', () => {
  expect(topOf([history])).toBe(50);
  expect(topOf([history, { undated: 51, years: [0] }])).toBe(75);
  expect(topOf([{ undated: 95, years: [0] }])).toBe(100);
  expect([5, 1, 0].map((step) => scaleText(75, step))).toEqual(['75%', '15%', '0%']);
});

it('draws from the undated floor to the share of today', () => {
  const { line, dated, floor } = growthOf(history, 40);
  expect(floor).toBe(HEIGHT * 0.75);
  expect(line).toBe('M0.0 75L130.0 50L260.0 0');
  expect(dated).toBe(`${line}V75H0Z`);
});

it('says nothing or everything only when it is so', () => {
  expect([0, 0.2, 0.5, 36.6, 99.8].map(inPercent)).toEqual(['0%', '<1%', '1%', '37%', '99%']);
});

it('starts a chart at a later year', () => {
  expect(since(history, 1)).toEqual({ undated: 10, years: [10, 30] });
  expect(marksOf(2000, 2027)).toEqual([2000, 2005, 2010, 2015, 2020]);
  expect(marksOf(2010, 2027)).toEqual([2010, 2015, 2020, 2025]);
  expect(marksOf(2020, 2027)).toEqual([2020, 2022, 2024, 2026]);
});
