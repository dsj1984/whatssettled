import { describe, expect, it } from 'vitest';
import { STATUS_WORDS } from '../explore/files.ts';
import { MAX_LIST_PAGES } from '../explore/state.ts';
import { areaOf } from './areas.ts';
import { ALL_HEADLINES } from './headline-rules.ts';
import {
  activeProblems,
  buildRow,
  fieldGroups,
  latestChanges,
  paginate,
  prizesOf,
  recentChanges,
  statusGroups,
  topChanges,
  withGroups,
} from './lists.ts';
import { isOpen } from './status.ts';
import { STATUS_FAMILIES, STATUS_GROUPS } from './status-groups.ts';
import { FAMILY_NOTES, kindOf, STATUS_KINDS } from './status-kinds.ts';
import { states } from './testing.ts';

describe('browse groups', () => {
  it('leave out merged problems', () => {
    expect(activeProblems(states).some((p) => p.id === 'P904')).toBe(false);
  });

  it('show a question in a row without calling the problem explained', () => {
    const riemann = activeProblems(states).find((p) => p.id === 'P2');
    if (!riemann) throw new Error('P2 is missing');
    expect(buildRow(states, riemann).question).toContain('prime numbers');
    const explained = withGroups(states).find((group) => group.path === 'with/an-explanation');
    expect(explained?.problems.map((p) => p.id)).toEqual(['P7']);
  });

  it('put every problem in at least one status', () => {
    const grouped = new Set(statusGroups(states).flatMap((g) => g.problems));
    expect(grouped.size).toBe(activeProblems(states).length);
  });

  it('cover each headline rule exactly once', () => {
    const rules = ALL_HEADLINES.map((r) => r.rule);
    expect(STATUS_GROUPS.flatMap((g) => kindOf(g).rules).sort()).toEqual([...rules].sort());
    expect(Object.keys(STATUS_KINDS)).toEqual(STATUS_GROUPS.map(({ slug }) => slug));
    // The catalog keeps them as the bits of 32-bit numbers.
    expect(STATUS_GROUPS.length).toBeLessThanOrEqual(32 * STATUS_WORDS);
  });

  it('put every status in exactly one family', () => {
    const slugs = STATUS_GROUPS.map(({ slug }) => slug);
    expect(STATUS_FAMILIES.flatMap(({ groups }) => groups).toSorted()).toEqual(slugs.toSorted());
    expect(Object.keys(FAMILY_NOTES)).toEqual(STATUS_FAMILIES.map(({ slug }) => slug));
  });

  it('name a prize once for a problem, however many parts it covers', () => {
    const problem = states.data.problems.find((p) => p.id === 'P7');
    expect(problem && prizesOf(states, problem)).toMatchObject([
      { name: 'Millennium Prize Problems', amount: '$1,000,000' },
    ]);
  });

  it('count a problem in every field above its own', () => {
    const [all, first] = fieldGroups(states);
    expect(all).toMatchObject({ name: 'Mathematics' });
    const others = fieldGroups(states).filter(({ name }) =>
      [
        'Psychology',
        'Physics',
        'Medicine',
        'Computer science',
        'Cryptography',
        'Archeology',
      ].includes(name),
    );
    const every = [all, ...others].flatMap((group) => group?.problems ?? []);
    expect(new Set(every)).toEqual(new Set(activeProblems(states)));
    expect(first?.name).toBe('Number theory');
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

it('a list stops at the page limit and still says how long it is', () => {
  const slices = paginate(Array.from({ length: 1000 }), 2);
  expect(slices).toHaveLength(MAX_LIST_PAGES);
  expect(slices.at(-1)?.pages).toBe(500);
});

describe('recent changes', () => {
  it('are newest first', () => {
    const { items, quietSince } = recentChanges(states, 5);
    expect(items[0]?.date).toBe('Dec 23, 2026');
    expect(quietSince).toBeNull();
  });

  it('link to the page of the problem, not to a part of it', () => {
    for (const { path } of recentChanges(states, 50).items) expect(path).toMatch(/^\/p\/[^#]+$/);
  });

  it('counts those of the last seven days', () => {
    const { items } = recentChanges(states, 999);
    const inDays = (days: number) =>
      latestChanges({
        ...states,
        asOf: new Date(Date.parse(items[0]?.iso ?? '') + days * 86_400_000).toISOString(),
      });
    expect(inDays(0).length).toBeGreaterThan(0);
    expect(inDays(7).every(({ iso }) => iso === items[0]?.iso)).toBe(true);
    expect(inDays(8)).toEqual([]);
  });

  it('say so when nothing has changed for two weeks', () => {
    expect(recentChanges({ ...states, asOf: '2027-01-20T00:00:00Z' }, 5).quietSince).toBe(
      'Dec 23, 2026',
    );
  });
});

describe('the changes on the home page', () => {
  it('are few, newest first, and never name a problem twice', () => {
    const items = topChanges(states, 3);
    expect(items).toHaveLength(3);
    expect(new Set(items.map(({ title }) => title)).size).toBe(3);
    const dates = items.map(({ iso }) => iso);
    expect(dates).toEqual(dates.toSorted().reverse());
  });

  it('prefer an answer that moved to a newer claim nobody has checked', () => {
    const all = topChanges(states, 99);
    const [first] = topChanges(states, 1);
    const rule = (id: string) => {
      const change = states.data.changes.find((each) => each.id === id);
      return states.data.statement_status.find((s) => s.statement_id === change?.statement_id)
        ?.headline_rule;
    };
    const moved = all.filter(({ id }) => !isOpen(rule(id) ?? ''));
    expect(moved.length).toBeGreaterThan(0);
    expect(first).toEqual(moved[0]);
  });

  it('show each area with recent news before any area has two', () => {
    const areaOfItem = ({ sciences }: { sciences: string[] }) => areaOf(sciences[0])?.slug;
    const finding = activeProblems(states).find((p) => p.id === 'P941');
    const [statement] = states.statementsByProblem.get(finding?.id ?? '') ?? [];
    const [change] = states.data.changes;
    if (!statement || !change) throw new Error('The fixtures are empty');
    // Older than all others, and of a kind that is always news.
    const at = new Date(Date.parse(states.asOf) - 20 * 86_400_000).toISOString();
    const other = { ...change, id: 'h_x', statement_id: statement.id, at, kind: 'correction' };
    const changes = [...states.data.changes, other as typeof change];
    const items = topChanges({ ...states, data: { ...states.data, changes } }, 3);
    expect(items.map(areaOfItem)).toContain('society');
    expect(items.map(areaOfItem)).toContain('math');
  });

  it('are none when nothing has happened', () => {
    expect(topChanges({ ...states, data: { ...states.data, changes: [] } }, 3)).toEqual([]);
  });
});

describe('the published headline table', () => {
  // `(name)` and similar stand for words that differ from case to case.
  const pattern = (say: string) =>
    new RegExp(
      `^${say
        .replace(/\([^)]*\)/g, '§')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replaceAll('§', '.+')}`,
    );

  it.each(ALL_HEADLINES)('$rule reads as the rule writes it', ({ rule, say }) => {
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
