import { describe, expect, it } from 'vitest';
import { factsSchema } from './facts.ts';
import { isNamedPeriod, type PeriodView, periodFacts, periodKey, placeText } from './periods.ts';

describe('periods', () => {
  it.each(['Phase 2', 'Period IIb', 'Early', 'Late Phase', 'III', '第一期'])(
    'does not compare "%s" between places',
    (name) => {
      expect(isNamedPeriod(name)).toBe(false);
    },
  );

  it.each(['Late Helladic IIIB', 'Old Kingdom', 'Bronze D', 'Yngre bronsålder'])(
    'compares "%s"',
    (name) => {
      expect(isNamedPeriod(name)).toBe(true);
    },
  );

  it('has one key for the same places in any order, and another for a narrower area', () => {
    const key = periodKey('Late Bronze', ['Syria', 'Israel'], null);
    expect(periodKey('late bronze', ['Israel', 'Syria'], null)).toBe(key);
    expect(periodKey('Late Bronze', ['Israel', 'Syria'], 'Coast')).not.toBe(key);
    expect(periodKey('Late Bronze period', ['Israel', 'Syria'], null)).toBe(key);
  });

  it('shortens a long list of places', () => {
    expect(placeText(['Crete'])).toBe('Crete');
    expect(placeText(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C, and 2 more');
  });

  it('refuses dates that the headline could not read', () => {
    const view: PeriodView = {
      name: 'Old Kingdom',
      places: ['Egypt'],
      area: null,
      span: '2670 BC to 2181 BC',
      url: 'https://example.org/',
      published: '2003',
      author: null,
      license: 'CC0-1.0',
      opens: true,
    };
    expect(factsSchema.parse(periodFacts(view))).toMatchObject({
      page: { title: 'Old Kingdom (Egypt)' },
      positions: [{ value: 'argued', original_word: '2670 BC to 2181 BC', said_by: null }],
    });
    expect(() => periodFacts({ ...view, span: 'long ago' })).toThrow('cannot read');
  });
});
