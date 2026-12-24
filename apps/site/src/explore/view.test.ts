import { describe, expect, it } from 'vitest';
import { STATUS_GROUPS } from '../lib/status-groups.ts';
import { EVERYTHING } from './state.ts';
import {
  chipsHtml,
  type FieldCount,
  fieldFacets,
  pageNumbers,
  type Row,
  rowHtml,
  statusFacets,
  visibleFields,
} from './view.ts';

const field = (id: string, count: number): FieldCount => ({
  id,
  name: id,
  parent: id.includes('/') ? (id.split('/')[0] ?? null) : null,
  count,
});
const row: Row = {
  id: 'P1',
  path: '/p/P1-x',
  title: '<img src=x>',
  question: 'Is "a" < b?',
  statuses: [5, 10],
  disagreement: true,
  fields: ['Logic & sets'],
  by: null,
  alsoCalled: [],
};

describe('a row', () => {
  it('escapes text and names every status in words', () => {
    const html = rowHtml(row);
    expect(html).not.toContain('<img');
    expect(html).toContain('Is &quot;a&quot; &lt; b?');
    expect(html).toContain('Logic &amp; sets');
    for (const i of row.statuses) expect(html).toContain(STATUS_GROUPS[i]?.short);
    expect(html).toContain('Sources disagree');
  });
});

describe('the list of fields', () => {
  it('leaves out the science when there is only one', () => {
    const shown = visibleFields([field('m', 5), field('m/a', 1), field('m/b', 4)], null);
    expect(shown.map((s) => s.field.id)).toEqual(['m/b', 'm/a']);
  });

  it('with several sciences opens only the chosen one', () => {
    const fields = [field('m', 5), field('m/a', 5), field('p', 9), field('p/a', 9)];
    const ids = (chosen: string | null) => visibleFields(fields, chosen).map((s) => s.field.id);
    expect(ids(null)).toEqual(['p', 'm']);
    expect(ids('m/a')).toEqual(['p', 'm', 'm/a']);
  });

  it('folds a long list and keeps the chosen field in sight', () => {
    const fields = [
      field('m', 99),
      ...Array.from({ length: 40 }, (_, i) => field(`m/${i}`, 40 - i)),
    ];
    const [first = '', rest] = fieldFacets({ ...EVERYTHING, field: 'm/39' }, fields).split(
      '<details',
    );
    expect(first).toContain('aria-current="true"');
    expect(rest).toContain('29 more fields');
  });
});

describe('filters', () => {
  it('that are on lead to the list without them', () => {
    const state = { ...EVERYTHING, status: 'open' };
    expect(statusFacets(state, new Set())).toContain('<a href="/browse" aria-current="true">');
    expect(chipsHtml(state, [])).toContain('href="/browse"');
  });
});

it('page numbers show both ends and the neighbors', () => {
  expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
  expect(pageNumbers(3, 9)).toEqual([1, 2, 3, 4, null, 9]);
  expect(pageNumbers(50, 6000)).toEqual([1, null, 49, 50, 51, null, 6000]);
});
