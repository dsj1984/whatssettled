import {
  STATUS_GROUPS,
  type StatusMark,
  WITH_GROUPS,
  type WithSlug,
} from '../lib/status-groups.ts';
import { type ExploreState, hrefOf } from './state.ts';

// The build and the browser draw the same lists, so both call these functions.
// They return HTML. Every value goes through `escapeHtml`.

/** One problem in a list. */
export interface Row {
  id: string;
  path: string;
  title: string;
  question: string | null;
  /** Who reported a finding, and when. Null for a question that nobody owns. */
  by: string | null;
  /** Places in STATUS_GROUPS. A problem with several parts can have several. */
  statuses: number[];
  disagreement: boolean;
  fields: string[];
  alsoCalled: string[];
}

export interface FieldCount {
  id: string;
  name: string;
  parent: string | null;
  count: number;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);
}

export const count = (n: number): string => n.toLocaleString('en-US');

const SHAPES: Record<StatusMark, string> = {
  other: '<circle class="f" fill="currentColor" cx="10" cy="10" r="8"/>',
  claimant: '<path class="f" fill="currentColor" d="M10 2a8 8 0 0 0 0 16z"/>',
  none: '',
  problem: '<path d="M6.5 6.5l7 7m0-7l-7 7"/>',
  listed: '<circle class="f" fill="currentColor" cx="10" cy="10" r="2.5"/>',
};

/** The attributes keep the marks apart when the stylesheet does not load. */
export function markSvg(mark: StatusMark): string {
  const dashes = mark === 'none' ? ' stroke-dasharray="2.5 2.5"' : '';
  return `<svg class="mk" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="8"${dashes}/>${SHAPES[mark]}</svg>`;
}

export function rowHtml(row: Row): string {
  const statuses = row.statuses.flatMap((i) => {
    const group = STATUS_GROUPS[i];
    return group ? [`<li>${markSvg(group.mark)}${escapeHtml(group.short)}</li>`] : [];
  });
  const also = row.alsoCalled.length > 0 ? [`Also called ${row.alsoCalled.join(', ')}`] : [];
  const meta = [row.by ?? '', row.fields.join(', '), row.id, ...also]
    .filter(Boolean)
    .map(escapeHtml);
  return `<li class="row"><div><h3><a href="${escapeHtml(row.path)}">${escapeHtml(row.title)}</a></h3>${
    row.question ? `<p>${escapeHtml(row.question)}</p>` : ''
  }<p class="meta">${meta.join('<span class="dot"> · </span>')}</p></div><ul class="states" aria-label="Status">${statuses.join('')}${
    row.disagreement
      ? '<li class="kind"><span aria-hidden="true">≠</span>Sources disagree</li>'
      : ''
  }</ul></li>`;
}

function facet(text: string, href: string, on: boolean, extra = '', kind = ''): string {
  // Following a filter that is on takes it off.
  const current = on ? ' aria-current="true"' : '';
  const off = on ? '<span class="off" aria-hidden="true">×</span>' : '';
  return `<li${kind ? ` class="${kind}"` : ''}><a href="${escapeHtml(href)}"${current}>${text}${extra}${off}</a></li>`;
}

/** Leaves out what would show nothing, so the list is as short as it can be. */
export function statusFacets(state: ExploreState, empty: ReadonlySet<string>): string {
  const shown = STATUS_GROUPS.filter((g) => g.slug === state.status || !empty.has(g.slug));
  return shown
    .map((group) => {
      const on = state.status === group.slug;
      const href = hrefOf({ ...state, status: on ? null : group.slug, page: 1 });
      const text = `${markSvg(group.mark)}<span class="grow">${escapeHtml(group.short)}</span>`;
      return facet(text, href, on);
    })
    .join('');
}

export function withFacets(state: ExploreState): string {
  return WITH_GROUPS.map(({ slug, name }) => {
    const on = state.with.includes(slug);
    const rest: WithSlug[] = state.with.filter((other) => other !== slug);
    const href = hrefOf({ ...state, with: on ? rest : [...rest, slug], page: 1 });
    return facet(`<span class="grow">${escapeHtml(name)}</span>`, href, on);
  }).join('');
}

const FIRST_FIELDS = 10;

/**
 * With one science, its fields. With several, the sciences, and below the chosen
 * one its fields, so the list stays short however many there are.
 */
export function visibleFields(
  fields: readonly FieldCount[],
  chosen: string | null,
): { field: FieldCount; nested: boolean }[] {
  const sorted = fields.toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const childrenOf = (id: string) => sorted.filter((f) => f.parent === id);
  const roots = sorted.filter((f) => f.parent === null);
  const [only] = roots;
  if (roots.length === 1 && only) {
    return childrenOf(only.id).map((field) => ({ field, nested: false }));
  }
  const root = chosen?.split('/')[0];
  return roots.flatMap((field) => [
    { field, nested: false },
    ...(field.id === root ? childrenOf(field.id).map((f) => ({ field: f, nested: true })) : []),
  ]);
}

export function fieldFacets(state: ExploreState, fields: readonly FieldCount[]): string {
  const items = visibleFields(fields, state.field).map(({ field, nested }) => {
    const on = state.field === field.id;
    const href = hrefOf({ ...state, field: on ? null : field.id, page: 1 });
    const number = `<span class="n">${count(field.count)}<span class="vh"> problems</span></span>`;
    const kind = [nested ? 'nested' : '', !on && field.count === 0 ? 'faint' : ''];
    return {
      on,
      html: facet(
        `<span class="grow">${escapeHtml(field.name)}</span>`,
        href,
        on,
        number,
        kind.filter(Boolean).join(' '),
      ),
    };
  });
  // The chosen one stays in sight, however few problems it has.
  const first = items.filter((item, i) => i < FIRST_FIELDS || item.on);
  const rest = items.filter((item) => !first.includes(item));
  const more =
    rest.length > 2
      ? `<details class="more"><summary>${rest.length} more fields</summary><ul class="facet">${rest.map((i) => i.html).join('')}</ul></details>`
      : '';
  const shown = more ? first : items;
  return `<ul class="facet">${shown.map((i) => i.html).join('')}</ul>${more}`;
}

/** The filters that are on, each a link that takes it off. */
export function chipsHtml(state: ExploreState, fields: readonly FieldCount[]): string {
  const chips: [string, ExploreState][] = [];
  const field = fields.find((f) => f.id === state.field);
  if (field) chips.push([field.name, { ...state, field: null, page: 1 }]);
  const status = STATUS_GROUPS.find((g) => g.slug === state.status);
  if (status) chips.push([status.name, { ...state, status: null, page: 1 }]);
  for (const { slug, name } of WITH_GROUPS.filter((g) => state.with.includes(g.slug))) {
    chips.push([name, { ...state, with: state.with.filter((s) => s !== slug), page: 1 }]);
  }
  const html = chips.map(
    ([name, without]) =>
      `<li><a class="chip" href="${escapeHtml(hrefOf(without))}"><span class="vh">Remove filter: </span>${escapeHtml(name)}<span aria-hidden="true">×</span></a></li>`,
  );
  if (chips.length > 1) {
    const clear = { ...state, field: null, status: null, with: [], page: 1 };
    html.push(`<li><a href="${escapeHtml(hrefOf(clear))}">Clear all</a></li>`);
  }
  return html.join('');
}

/** First, last, and the pages around this one. Null stands for a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const near = [1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages);
  const wanted = [...new Set(near)].sort((a, b) => a - b);
  return wanted.flatMap((n, i) => {
    const before = wanted[i - 1] ?? 0;
    if (n - before === 2) return [n - 1, n];
    return n - before > 2 ? [null, n] : [n];
  });
}

export function pagerHtml(page: number, pages: number, href: (page: number) => string): string {
  if (pages < 2) return '';
  const link = (n: number, text: string, attributes = '') =>
    `<li><a href="${escapeHtml(href(n))}"${attributes}>${text}</a></li>`;
  const numbers = pageNumbers(page, pages).map((n) => {
    if (n === null) return '<li class="gap" aria-hidden="true">…</li>';
    const label = `<span class="vh">Page </span>${count(n)}`;
    return link(n, label, n === page ? ' aria-current="page"' : '');
  });
  return `<ul class="pager">${page > 1 ? link(page - 1, 'Previous', ' rel="prev"') : ''}${numbers.join('')}${
    page < pages ? link(page + 1, 'Next', ' rel="next"') : ''
  }</ul>`;
}
