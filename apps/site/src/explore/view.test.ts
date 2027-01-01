import { describe, expect, it } from 'vitest';
import { EVERYTHING } from './state.ts';
import {
  chipsHtml,
  crumbHtml,
  type FieldCount,
  fieldFacets,
  nextFields,
  pageNumbers,
  type Row,
  rowHtml,
  statusFacets,
  withFacets,
} from './view.ts';

const field = (id: string, count: number): FieldCount => ({
  id,
  name: id,
  parent: id.includes('/') ? (id.split('/')[0] ?? null) : null,
  area: 'math',
  count,
});
const row: Row = {
  id: 'P1',
  path: '/p/P1-x',
  title: '<img src=x>',
  question: 'Is "a" < b?',
  statuses: [5, 10],
  state: { icon: 'settled', text: 'Settled in part', note: '1 part proved, 2 open' },
  disagreement: '2 lists still say open',
  fields: ['Logic & sets'],
  area: 'math',
  science: 'm',
  by: null,
  alsoCalled: [],
};

describe('a row', () => {
  it('escapes text and says one status, with a word on its parts', () => {
    const html = rowHtml(row);
    expect(html).not.toContain('<img');
    expect(html).toContain('Is &quot;a&quot; &lt; b?');
    expect(html).toContain('Logic &amp; sets');
    expect(html).toContain('Settled in part<small>1 part proved, 2 open</small>');
    expect(html).toContain('2 lists still say open');
  });
});

describe('the list of fields', () => {
  const fields = [field('m', 5), field('m/a', 1), field('m/b', 4), field('p', 9), field('p/a', 9)];
  const ids = (chosen: string | null, of = fields) => nextFields(of, chosen).map((f) => f.id);

  it('leaves out the science when there is only one', () => {
    expect(ids(null, fields.slice(0, 3))).toEqual(['m/b', 'm/a']);
  });

  it('goes from the sciences to the parts of one, and from a part to the others', () => {
    expect(ids(null)).toEqual(['p', 'm']);
    expect(ids('m')).toEqual(['m/b', 'm/a']);
    expect(ids('m/a')).toEqual(['m/b', 'm/a']);
  });

  it('leads back up, by way of the area', () => {
    const html = crumbHtml({ ...EVERYTHING, field: 'm/a' }, fields);
    expect(html).toMatch(/All fields.*Mathematics and Computing.*href="\/browse\/field\/m"/);
  });

  it('shows the parts of the chosen field first, then the other fields', () => {
    const html = fieldFacets({ ...EVERYTHING, field: 'm/a' }, fields);
    const order = ['m', 'm/a', 'm/b', 'p'].map((id) => html.indexOf(`<span>${id}<`));
    expect(order.every((at, i) => at > (order[i - 1] ?? 0))).toBe(true);
    expect(html).toMatch(/Remove filter: m\/a/);
  });
});

describe('filters', () => {
  const none = new Set<string>();

  it('that are on are named on their button, beside a link to the list without them', () => {
    const state = { ...EVERYTHING, status: 'open', with: ['a-prize' as const] };
    const status = statusFacets(state, none, {});
    expect(status).toContain('<span class="vh">Status: </span><span class="what">Open</span>');
    expect(status).toContain('class="off" href="/browse/with/a-prize"');
    expect(withFacets(state)).toContain('class="off" href="/browse/status/open"');
    expect(withFacets(EVERYTHING)).not.toContain('class="off"');
  });

  it('come off together when there are several', () => {
    expect(chipsHtml({ ...EVERYTHING, status: 'open' })).toBe('');
    const two = { ...EVERYTHING, q: 'prime', status: 'open', field: 'm' };
    expect(chipsHtml(two)).toBe('<li><a href="/search?q=prime">Clear</a></li>');
    expect(chipsHtml({ ...EVERYTHING, kind: 'x' }, undefined, 'Planets')).toContain('Planets');
  });

  it('show the family of an exact status, and the others in it', () => {
    const html = statusFacets({ ...EVERYTHING, status: 'mixed-results' }, none, {});
    expect(html).toContain('href="/browse/group/disputed" aria-current="true"');
    expect(html).toContain('href="/browse/status/conflicting"');
    expect(statusFacets(EVERYTHING, none, {})).not.toContain('/browse/status/');
  });

  it('leave out a family that would show nothing', () => {
    const empty = new Set(['rated', 'no-serious-attack']);
    expect(statusFacets(EVERYTHING, none, {})).toContain('Under review');
    expect(statusFacets(EVERYTHING, empty, {})).not.toContain('Under review');
  });
});

it('page numbers show both ends and the neighbors', () => {
  expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
  expect(pageNumbers(3, 9)).toEqual([1, 2, 3, 4, null, 9]);
  expect(pageNumbers(50, 6000)).toEqual([1, null, 49, 50, 51, null, 6000]);
});
