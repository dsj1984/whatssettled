import { describe, expect, it } from 'vitest';
import { HEADLINE_TABLE } from './headline-rules.ts';
import {
  activeProblems,
  buildProblemItem,
  fieldGroups,
  paginate,
  prizeGroups,
  recentChanges,
  STATUS_GROUPS,
  searchTerms,
  statusGroups,
} from './lists.ts';
import { rankResults, type SearchItem } from './search-rank.ts';
import { states } from './testing.ts';

describe('browse groups', () => {
  it('leave out merged problems', () => {
    expect(activeProblems(states).some((p) => p.id === 'P904')).toBe(false);
  });

  it('put every problem in at least one status', () => {
    const grouped = new Set(statusGroups(states).flatMap((g) => g.problems));
    expect(grouped.size).toBe(activeProblems(states).length);
  });

  it('cover each headline rule exactly once', () => {
    expect(STATUS_GROUPS.flatMap((g) => g.rules)).toEqual(HEADLINE_TABLE.map((r) => r.rule));
  });

  it('list a problem once under a prize', () => {
    const [prize] = prizeGroups(states);
    expect(prize).toMatchObject({ name: 'Millennium Prize Problems', amount: '$1,000,000' });
    expect(prize?.problems).toHaveLength(3);
  });

  it('start with the largest field', () => {
    expect(fieldGroups(states)[0]?.name).toBe('Number theory');
  });
});

describe('pages of a list', () => {
  it('split at the page size', () => {
    expect(paginate([1, 2, 3], 2).map((p) => p.items)).toEqual([[1, 2], [3]]);
  });

  it('keep one page for an empty list, so the page can say so', () => {
    expect(paginate([])).toEqual([{ items: [], page: 1, pages: 1 }]);
  });
});

describe('recent changes', () => {
  it('are newest first', () => {
    const { items, quietSince } = recentChanges(states);
    expect(items[0]?.date).toBe('Dec 23, 2026');
    expect(quietSince).toBeNull();
  });

  it('say so when nothing has changed for two weeks', () => {
    expect(recentChanges({ ...states, asOf: '2027-01-20T00:00:00Z' }).quietSince).toBe(
      'Dec 23, 2026',
    );
  });
});

describe('the published headline table', () => {
  // `(name)` and similar stand for words that differ from case to case.
  const pattern = (say: string) =>
    new RegExp(
      `^${say
        .replace(/\([^)]*\)/g, '§')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace('§', '.+')}`,
    );

  it.each(HEADLINE_TABLE)('$rule reads as the rule writes it', ({ rule, say }) => {
    const headlines = states.data.statement_status.filter((s) => s.headline_rule === rule);
    expect(headlines.length).toBeGreaterThan(0);
    for (const { headline_text } of headlines) {
      const text = headline_text
        .replace('A disproof', 'A proof')
        .replace('No passed check', 'No check');
      expect(text).toMatch(pattern(say));
    }
  });
});

describe('search ranking', () => {
  const items = activeProblems(states).map(
    (p): SearchItem => ({
      ...buildProblemItem(states, p),
      terms: searchTerms(states, p),
      featured: p.featured_rank !== null,
    }),
  );
  const first = (query: string) => rankResults(items.toReversed(), query)[0]?.id;

  it.each([
    ['bsd', 'P7'],
    ['weakbsd', 'P7'],
    ['weierstrasscurve affine rat weakbsd', 'P7'],
    ['p3', 'P3'],
    ['navier stokes', 'P5'],
    ['jacobian', 'P6'],
  ])('puts the exact name %j first', (query, id) => {
    expect(first(query)).toBe(id);
  });
});
