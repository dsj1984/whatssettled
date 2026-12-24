import { describe, expect, it } from 'vitest';
import {
  formatSpan,
  fromIsoYear,
  parseSpan,
  type Span,
  spansOverlap,
  yearsBetween,
  yearsDiffer,
} from './years.ts';

describe('years', () => {
  it.each<[string, Span]>([
    ['2670 BC to 2181 BC', { start: [-2670, -2670], end: [-2181, -2181] }],
    ['2100 BC/2050 BC to 1700 BC', { start: [-2100, -2050], end: [-1700, -1700] }],
    ['27 BC to AD 14', { start: [-27, -27], end: [14, 14] }],
  ])('writes and reads %s', (text, span) => {
    expect(formatSpan(span)).toBe(text);
    expect(parseSpan(text)).toEqual(span);
  });

  it.each(['', '2670 BC', 'about 2670 BC to 2181 BC', '1 BC to 2 BC to 3 BC', 'reported'])(
    'does not read "%s"',
    (text) => {
      expect(parseSpan(text)).toBeNull();
    },
  );

  it('has no year 0', () => {
    expect([-2669, 0, 1].map(fromIsoYear)).toEqual([-2670, -1, 1]);
  });

  it('knows when dates are about two periods', () => {
    const [west, east] = ['AD 265 to AD 420', 'AD 1115 to AD 1234'].map(parseSpan) as [Span, Span];
    expect(spansOverlap([west, east])).toBe(false);
    expect(spansOverlap([west, { start: [300, 350], end: [1000, 1000] }])).toBe(true);
  });

  it('takes ranges that overlap, or nearly so, for the same date', () => {
    expect(
      yearsDiffer([
        [-2100, -2050],
        [-2060, -2060],
      ]),
    ).toBe(false);
    expect(
      yearsDiffer([
        [-2100, -2100],
        [-2095, -2095],
      ]),
    ).toBe(false);
    expect(
      yearsDiffer([
        [-2100, -2100],
        [-2094, -2094],
      ]),
    ).toBe(true);
    expect(
      yearsBetween([
        [-2100, -2050],
        [-2200, -2200],
      ]),
    ).toBe('2200 BC to 2050 BC');
  });
});
