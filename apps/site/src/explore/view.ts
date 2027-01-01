import { AREA_NAMES, type AreaSlug } from '../lib/area-names.ts';
import {
  familyOf,
  STATUS_FAMILIES,
  STATUS_GROUPS,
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
  /** Places in STATUS_GROUPS, for the filters. A problem with several parts can have several. */
  statuses: number[];
  /** The one status that the list shows: a slug in STATUS_GROUPS, its words, and a line below. */
  state: { icon: string; text: string; note: string | null };
  /** Why its sources differ, in a few words. Null when they do not. */
  disagreement: string | null;
  fields: string[];
  /** Where its first field belongs. Null for a field that no area has. */
  area: AreaSlug | null;
  /** The ID of that whole field, such as `mathematics`. */
  science: string | null;
  alsoCalled: string[];
}

export interface FieldCount {
  id: string;
  name: string;
  parent: string | null;
  area: AreaSlug | null;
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

/** The icon of a status or a yes-or-no filter. Page.astro puts the drawings in every page. */
export function iconSvg(slug: string): string {
  return `<svg class="mk" width="20" height="20" aria-hidden="true"><use href="#i-${slug}"/></svg>`;
}

/** The same, as a button that says what it means. Not inside a link, which cannot hold one. */
export function tipHtml(slug: string): string {
  return `<button type="button" class="tip" aria-label="What this means">${iconSvg(slug)}</button>`;
}

/** The color of an area. The name of the field is always beside it. */
export function areaDot(area: AreaSlug | null): string {
  return area ? `<i class="dot" data-area="${area}"></i>` : '';
}

function statesHtml(row: Row): string {
  const { icon, text, note } = row.state;
  const below = note ? `<small>${escapeHtml(note)}</small>` : '';
  return `<ul class="states" aria-label="Status"><li>${tipHtml(icon)}<span>${escapeHtml(text)}${below}</span></li>${
    row.disagreement
      ? `<li class="kind">${tipHtml('a-disagreement')}${escapeHtml(row.disagreement)}</li>`
      : ''
  }</ul>`;
}

const titleHtml = (row: Row) =>
  `<h3><a href="${escapeHtml(row.path)}">${escapeHtml(row.title)}</a></h3>`;

export function rowHtml(row: Row): string {
  const also = row.alsoCalled.length > 0 ? [`Also called ${row.alsoCalled.join(', ')}`] : [];
  const meta = [row.by ?? '', row.fields.join(', '), row.id, ...also]
    .filter(Boolean)
    .map(escapeHtml);
  return `<li class="row"><div>${titleHtml(row)}${
    row.question ? `<p>${escapeHtml(row.question)}</p>` : ''
  }<p class="meta">${areaDot(row.area)}${meta.join('<span class="sep"> · </span>')}</p></div>${statesHtml(row)}</li>`;
}

function facet(text: string, href: string, on: boolean, extra = '', kind = ''): string {
  // Following a filter that is on takes it off.
  const current = on ? ' aria-current="true"' : '';
  const off = on
    ? '<span class="vh"> (on, follow to remove)</span><span class="off" aria-hidden="true">×</span>'
    : '';
  return `<li${kind ? ` class="${kind}"` : ''}><a href="${escapeHtml(href)}"${current}>${text}${extra}${off}</a></li>`;
}

const isEmpty = (groups: readonly string[], empty: ReadonlySet<string>) =>
  groups.every((slug) => empty.has(slug));

/** The families of statuses. Leaves out what would show nothing beside the other filters. */
export function familyFacets(state: ExploreState, empty: ReadonlySet<string>): string {
  const chosen = state.group ?? familyOf(state.status)?.slug;
  const plain = { ...state, group: null, status: null, page: 1 };
  const all = `<li><a href="${escapeHtml(hrefOf(plain))}"${chosen ? '' : ' aria-current="true"'}>All</a></li>`;
  return (
    all +
    STATUS_FAMILIES.filter(({ slug, groups }) => slug === chosen || !isEmpty(groups, empty))
      .map(({ slug, name, groups }) => {
        const href = escapeHtml(hrefOf({ ...plain, group: slug }));
        const current = slug === chosen ? ' aria-current="true"' : '';
        return `<li><a href="${href}"${current}>${iconSvg(groups[0])}${escapeHtml(name)}</a></li>`;
      })
      .join('')
  );
}

/** The exact statuses in the chosen family, when it has more than one to choose from. */
export function statusFacets(state: ExploreState, empty: ReadonlySet<string>): string {
  const family = STATUS_FAMILIES.find(({ slug }) => slug === state.group) ?? familyOf(state.status);
  const shown = STATUS_GROUPS.filter(
    ({ slug }) => family?.groups.includes(slug) && (slug === state.status || !empty.has(slug)),
  );
  if (!family || (shown.length < 2 && !state.status)) return '';
  return shown
    .map((group) => {
      const on = state.status === group.slug;
      const next = on ? { status: null, group: family.slug } : { status: group.slug, group: null };
      const href = hrefOf({ ...state, ...next, page: 1 });
      return facet(`${iconSvg(group.slug)}${escapeHtml(group.short)}`, href, on);
    })
    .join('');
}

export function withFacets(state: ExploreState): string {
  return WITH_GROUPS.map(({ slug, name }) => {
    const on = state.with.includes(slug);
    const rest: WithSlug[] = state.with.filter((other) => other !== slug);
    const href = hrefOf({ ...state, with: on ? rest : [...rest, slug], page: 1 });
    return facet(`${iconSvg(slug)}${escapeHtml(name)}`, href, on);
  }).join('');
}

/** More would push the list itself off a small screen. */
const FIRST_FIELDS = 5;

/**
 * Where a reader can go from here: the whole fields, then the parts of the one they
 * chose, and beside a chosen part the others. So the list stays short.
 */
export function nextFields(fields: readonly FieldCount[], chosen: string | null): FieldCount[] {
  const sorted = fields.toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const partsOf = (id: string) => sorted.filter((f) => f.parent === id);
  const wholes = sorted.filter((f) => f.parent === null);
  const [only] = wholes;
  if (chosen === null) return wholes.length === 1 && only ? partsOf(only.id) : wholes;
  const parts = partsOf(chosen);
  if (parts.length > 0) return parts;
  const parent = fields.find((f) => f.id === chosen)?.parent;
  return parent ? partsOf(parent) : [];
}

export function fieldFacets(state: ExploreState, fields: readonly FieldCount[]): string {
  const next = nextFields(fields, state.field).filter((f) => f.count > 0 || f.id === state.field);
  // With no field chosen they are whole fields of different areas, so show which.
  const dots = state.field === null;
  const items = next.map((field) => {
    const on = state.field === field.id;
    const href = hrefOf({ ...state, field: on ? field.parent : field.id, page: 1 });
    const number = ` <span class="n">${count(field.count)}<span class="vh"> problems</span></span>`;
    const name = `${dots ? areaDot(field.area) : ''}${escapeHtml(field.name)}`;
    return { on, html: facet(name, href, on, number) };
  });
  if (items.length === 0) return '';
  // The chosen one stays in sight, however few problems it has.
  const first = items.filter((item, i) => i < FIRST_FIELDS || item.on);
  const rest = items.filter((item) => !first.includes(item));
  const more =
    rest.length > 2
      ? `<details class="more"><summary>${rest.length} more</summary><ul class="picks">${rest.map((i) => i.html).join('')}</ul></details>`
      : '';
  const shown = more ? first : items;
  return `<ul class="picks">${shown.map((i) => i.html).join('')}</ul>${more}`;
}

/** Where the list belongs: every field, the area, and the field above a part. */
export function crumbHtml(state: ExploreState, fields: readonly FieldCount[]): string {
  const field = fields.find((f) => f.id === state.field);
  if (!field) return '';
  const link = (name: string, to: string | null) =>
    `<a href="${escapeHtml(hrefOf({ ...state, field: to, page: 1 }))}">${escapeHtml(name)}</a>`;
  const parent = fields.find((f) => f.id === field.parent);
  return [
    link('All fields', null),
    ...(field.area ? [`<span>${areaDot(field.area)}${AREA_NAMES[field.area]}</span>`] : []),
    ...(parent ? [link(parent.name, parent.id)] : []),
  ].join('');
}

/** The filters that are on, each a link that takes it off. */
export function chipsHtml(
  state: ExploreState,
  fields: readonly FieldCount[],
  ring?: string,
  kind?: string,
  evidence?: string,
): string {
  const chips: [string, ExploreState][] = [];
  const field = fields.find((f) => f.id === state.field);
  if (field) chips.push([field.name, { ...state, field: null, page: 1 }]);
  const status =
    STATUS_GROUPS.find((g) => g.slug === state.status) ??
    STATUS_FAMILIES.find((f) => f.slug === state.group);
  if (status) chips.push([status.name, { ...state, group: null, status: null, page: 1 }]);
  for (const { slug, name } of WITH_GROUPS.filter((g) => state.with.includes(g.slug))) {
    chips.push([name, { ...state, with: state.with.filter((s) => s !== slug), page: 1 }]);
  }
  if (kind) chips.push([kind, { ...state, kind: null, page: 1 }]);
  if (evidence) chips.push([evidence, { ...state, evidence: null, page: 1 }]);
  if (ring) chips.push([ring, { ...state, ring: null, page: 1 }]);
  // The title already names a single one, and the filters above it can take it off.
  if (chips.length === 1 && !state.q && !ring && !kind && !evidence) return '';
  const html = chips.map(
    ([name, without]) =>
      `<li><a class="chip" href="${escapeHtml(hrefOf(without))}"><span class="vh">Remove filter: </span>${escapeHtml(name)}<span aria-hidden="true">×</span></a></li>`,
  );
  if (chips.length > 1) {
    const clear = {
      ...state,
      field: null,
      group: null,
      status: null,
      with: [],
      ring: null,
      kind: null,
      evidence: null,
      page: 1,
    };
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
