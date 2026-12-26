import { describe, expect, it } from 'vitest';
import { EVERYTHING, type ExploreState, hrefOf, MAX_LIST_PAGES, parseState } from './state.ts';

const NUMBERS = 'mathematics/number-theory';
const fields = new Set(['mathematics', NUMBERS]);
const read = (path: string) => parseState(new URL(path, 'https://site.invalid'), fields);
const state = (change: Partial<ExploreState>): ExploreState => ({ ...EVERYTHING, ...change });

describe('the address of a view', () => {
  it.each([
    ['/browse', {}],
    ['/browse/2', { page: 2 }],
    [`/browse/field/${NUMBERS}`, { field: NUMBERS }],
    [`/browse/field/${NUMBERS}/3`, { field: NUMBERS, page: 3 }],
    ['/browse/status/open', { status: 'open' }],
    ['/browse/group/held-up', { group: 'held-up' }],
    [`/browse?field=${NUMBERS}&group=open`, { field: NUMBERS, group: 'open' }],
    [`/browse?field=${NUMBERS}&ring=recent`, { field: NUMBERS, ring: 'recent' }],
    ['/browse/with/a-prize/2', { with: ['a-prize'], page: 2 }],
    [`/browse?field=${NUMBERS}&status=open`, { field: NUMBERS, status: 'open' }],
    [`/browse?field=${NUMBERS}&evidence=disproved`, { field: NUMBERS, evidence: 'disproved' }],
    ['/browse?with=a-disagreement&with=a-prize', { with: ['a-disagreement', 'a-prize'] }],
    [
      '/search?q=a%20%26%20b&status=open&sort=name&page=2',
      { q: 'a & b', status: 'open', sort: 'name', page: 2 },
    ],
  ] as [string, Partial<ExploreState>][])('%s reads back as it was written', (path, change) => {
    expect(hrefOf(state(change))).toBe(path);
    expect(read(path)).toEqual(state(change));
  });

  it('uses a query for pages that have no file', () => {
    const page = MAX_LIST_PAGES + 1;
    expect(hrefOf(state({ status: 'open', page }))).toBe(`/browse?status=open&page=${page}`);
  });

  it('ignores what it does not know', () => {
    expect(read('/browse?field=x&status=<b>&with=y&sort=z&page=-1')).toEqual(EVERYTHING);
  });
});
