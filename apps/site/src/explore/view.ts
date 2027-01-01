import { AREA_NAMES, type AreaSlug } from '../lib/area-names.ts';
import {
  familyOf,
  STATUS_FAMILIES,
  STATUS_GROUPS,
  WITH_GROUPS,
  type WithSlug,
} from '../lib/status-groups.ts';
import { EVERYTHING, type ExploreState, hrefOf } from './state.ts';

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

interface Option {
  name: string;
  href: string;
  on: boolean;
  /** HTML before the name: an icon or the color of an area. */
  mark?: string;
  note?: string | undefined;
  /** HTML after the name. */
  extra?: string;
  /** A part of the one above it. */
  isPart?: boolean;
}

function optionHtml({ name, href, on, mark = '', note, extra = '', isPart }: Option): string {
  // Following a filter that is on takes it off.
  const current = on ? ' aria-current="true"' : '';
  const off = on ? '<span class="vh"> (on, follow to remove)</span>' : '';
  const below = note ? `<small>${escapeHtml(note)}</small>` : '';
  const tip = note ? ` data-tip="${escapeHtml(`${name}\n${note}`)}"` : '';
  return `<li${isPart ? ' class="sub"' : ''}><a href="${escapeHtml(href)}"${current}${tip}>${mark}<span>${escapeHtml(name)}${off}${below}</span>${extra}</a></li>`;
}

const optionsHtml = (options: readonly Option[], kind = '') =>
  `<ul class="options${kind}">${options.map(optionHtml).join('')}</ul>`;

/**
 * One button of the filter bar with its menu. It opens without a script. The button names
 * what is chosen, and the link beside it takes that off.
 */
function menuHtml(label: string, chosen: readonly string[], without: string, body: string): string {
  const [only = ''] = chosen;
  const text =
    chosen.length === 1
      ? `<span class="vh">${label}: </span><span class="what">${escapeHtml(only)}</span>`
      : `${label}${chosen.length > 0 ? ` <span class="n">${chosen.length}<span class="vh"> chosen</span></span>` : ''}`;
  const off =
    chosen.length > 0
      ? `<a class="off" href="${escapeHtml(without)}"><span class="vh">Remove filter: ${escapeHtml(chosen.join(', '))}</span><span aria-hidden="true">×</span></a>`
      : '';
  return `<div class="filter${off && ' on'}"><details name="filter"><summary>${text}</summary><div class="panel"><p class="narrow">${label}<button type="button" class="done">Done</button></p>${body}</div></details>${off}</div>`;
}

const isEmpty = (groups: readonly string[], empty: ReadonlySet<string>) =>
  groups.every((slug) => empty.has(slug));

/**
 * The families of statuses, and below the chosen one its exact statuses. Leaves out what would
 * show nothing beside the other filters. `notes` has the meaning of each, by `group/` and its slug.
 */
export function statusFacets(
  state: ExploreState,
  empty: ReadonlySet<string>,
  notes: Readonly<Record<string, string>>,
): string {
  const exact = STATUS_GROUPS.find(({ slug }) => slug === state.status);
  const family = STATUS_FAMILIES.find(({ slug }) => slug === state.group) ?? familyOf(state.status);
  const plain = { ...state, group: null, status: null, page: 1 };
  const options = STATUS_FAMILIES.filter(
    ({ slug, groups }) => slug === family?.slug || !isEmpty(groups, empty),
  ).flatMap(({ slug, name, groups }): Option[] => {
    const on = slug === state.group;
    const option = {
      name,
      href: hrefOf(on ? plain : { ...plain, group: slug }),
      on,
      mark: iconSvg(groups[0]),
      note: notes[`group/${slug}`],
    };
    if (slug !== family?.slug) return [option];
    const shown = STATUS_GROUPS.filter(
      (group) => groups.includes(group.slug) && (group === exact || !empty.has(group.slug)),
    );
    if (shown.length < 2 && !exact) return [option];
    const parts = shown.map((group) => ({
      name: group.short,
      href: hrefOf({ ...plain, ...(group === exact ? { group: slug } : { status: group.slug }) }),
      on: group === exact,
      mark: iconSvg(group.slug),
      isPart: true,
    }));
    return [option, ...parts];
  });
  const chosen = exact?.short ?? family?.name;
  return menuHtml('Status', chosen ? [chosen] : [], hrefOf(plain), optionsHtml(options));
}

export function withFacets(state: ExploreState): string {
  const options = WITH_GROUPS.map(({ slug, name, note }): Option => {
    const on = state.with.includes(slug);
    const rest: WithSlug[] = state.with.filter((other) => other !== slug);
    const href = hrefOf({ ...state, with: on ? rest : [...rest, slug], page: 1 });
    return { name, href, on, mark: iconSvg(slug), note };
  });
  const chosen = options.filter(({ on }) => on).map(({ name }) => name);
  return menuHtml('More', chosen, hrefOf({ ...state, with: [], page: 1 }), optionsHtml(options));
}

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

/** The parts of the chosen field, then every whole one. */
export function fieldFacets(state: ExploreState, fields: readonly FieldCount[]): string {
  const option = (field: FieldCount, isPart = false): Option => {
    const on = state.field === field.id;
    return {
      name: field.name,
      href: hrefOf({ ...state, field: on ? field.parent : field.id, page: 1 }),
      on,
      mark: isPart ? '' : areaDot(field.area),
      extra: `<span class="n">${count(field.count)}<span class="vh"> problems</span></span>`,
      isPart,
    };
  };
  // By name, because a reader looks for one they know.
  const shown = (some: readonly FieldCount[]) =>
    some
      .filter((f) => f.count > 0 || f.id === state.field)
      .toSorted((a, b) => a.name.localeCompare(b.name));
  const chosen = fields.find((f) => f.id === state.field);
  const whole = chosen?.parent ? fields.find((f) => f.id === chosen.parent) : chosen;
  const others = shown(nextFields(fields, null)).filter((f) => f !== whole);
  const near = whole
    ? optionsHtml(
        [option(whole), ...shown(nextFields(fields, state.field)).map((f) => option(f, true))],
        ' many',
      )
    : '';
  const rest =
    others.length > 0
      ? optionsHtml(
          others.map((f) => option(f)),
          ' many',
        )
      : '';
  const body = `${near}${near && rest ? '<p class="label">Other fields</p>' : ''}${rest}`;
  const without = hrefOf({ ...state, field: null, page: 1 });
  return menuHtml('Field', chosen ? [chosen.name] : [], without, body);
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

/** The filters that are on and have no button of their own, and a link that takes all off. */
export function chipsHtml(
  state: ExploreState,
  ring?: string,
  kind?: string,
  evidence?: string,
): string {
  const chips: [string | undefined, ExploreState][] = [
    [kind, { ...state, kind: null, page: 1 }],
    [evidence, { ...state, evidence: null, page: 1 }],
    [ring, { ...state, ring: null, page: 1 }],
  ];
  const named = chips.flatMap(([name, without]) =>
    name
      ? `<li><a class="chip" href="${escapeHtml(hrefOf(without))}"><span class="vh">Remove filter: </span>${escapeHtml(name)}<span aria-hidden="true">×</span></a></li>`
      : [],
  );
  const on =
    named.length + [state.field, state.group ?? state.status, state.with[0]].filter(Boolean).length;
  const { q, sort } = state;
  const clear = `<li><a href="${escapeHtml(hrefOf({ ...EVERYTHING, q, sort }))}">Clear</a></li>`;
  return named.join('') + (on > 1 ? clear : '');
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
