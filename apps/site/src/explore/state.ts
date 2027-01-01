import {
  STATUS_FAMILIES,
  STATUS_GROUPS,
  WITH_GROUPS,
  type WithSlug,
} from '../lib/status-groups.ts';

/** Here and not in `view.ts`, which a page then loads only to draw another list. */
export const resultsFor = (q: string) => `Results for “${q}”`;

/** Problems on one page of a list. */
export const PAGE_SIZE = 50;
/**
 * Pages of one list that are built as files. Nobody pages further than this, and
 * without a limit the lists would outnumber the problems. Scripts reach the rest.
 */
export const MAX_LIST_PAGES = 50;

export const SORTS = [
  { slug: 'suggested', name: 'Suggested' },
  { slug: 'name', name: 'Name' },
  { slug: 'changed', name: 'Last change' },
] as const;
export type Sort = (typeof SORTS)[number]['slug'];

/** What the reader is looking at. The address holds all of it, so any view can be shared. */
export interface ExploreState {
  q: string;
  field: string | null;
  /** A family of statuses. Null when one exact status is chosen. */
  group: string | null;
  status: string | null;
  with: readonly WithSlug[];
  /** A part of a ring, such as "recent", or "recent.math" for an area. See `RING_PARTS`. */
  ring: string | null;
  /** A slug of SERIES. Only the catalog knows them, which keeps their names out of every list page. */
  kind: string | null;
  /** A group of /evidence. Only the catalog knows them, too. */
  evidence: string | null;
  sort: Sort;
  page: number;
}

export const EVERYTHING: ExploreState = {
  q: '',
  field: null,
  group: null,
  status: null,
  with: [],
  ring: null,
  kind: null,
  evidence: null,
  sort: 'suggested',
  page: 1,
};

/** The file of a list that has one, such as "field/mathematics/number-theory". */
function listPath(state: ExploreState): string | null {
  if (
    state.q ||
    state.ring ||
    state.kind ||
    state.evidence ||
    state.sort !== 'suggested' ||
    state.page > MAX_LIST_PAGES
  )
    return null;
  const parts = [
    ...(state.field ? [`field/${state.field}`] : []),
    ...(state.group ? [`group/${state.group}`] : []),
    ...(state.status ? [`status/${state.status}`] : []),
    ...state.with.map((slug) => `with/${slug}`),
  ];
  if (parts.length > 1) return null;
  return ['/browse', ...parts, ...(state.page > 1 ? [state.page] : [])].join('/');
}

/** A list that was built as a file has a plain address. Every other view has a query. */
export function hrefOf(state: ExploreState): string {
  const path = listPath(state);
  if (path) return path;
  const query = [
    ['q', state.q],
    ['field', state.field],
    ['group', state.group],
    ['status', state.status],
    ...state.with.map((slug) => ['with', slug]),
    ['ring', state.ring],
    ['kind', state.kind],
    ['evidence', state.evidence],
    ['sort', state.sort === 'suggested' ? '' : state.sort],
    ['page', state.page > 1 ? String(state.page) : ''],
  ]
    .filter(([, value]) => value)
    // Slashes are allowed in a query, and easier to read.
    .map(([key, value]) => `${key}=${encodeURIComponent(value ?? '').replaceAll('%2F', '/')}`);
  return `${state.q ? '/search' : '/browse'}?${query.join('&')}`;
}

/** Reads an address. Values that mean nothing are ignored. */
export function parseState(url: URL, fields: ReadonlySet<string>): ExploreState {
  const [, , kind = '', ...rest] = url.pathname.split('/');
  const last = rest.at(-1) ?? kind;
  const numbered = url.pathname.startsWith('/browse') && /^\d+$/.test(last);
  const name = (numbered && rest.length > 0 ? rest.slice(0, -1) : rest).join('/');
  const inPath = (wanted: string) => (kind === wanted ? name : null);
  const query = url.searchParams;

  const field = inPath('field') ?? query.get('field');
  const wanted = inPath('status') ?? query.get('status');
  const status = STATUS_GROUPS.find((g) => g.slug === wanted)?.slug ?? null;
  const group = inPath('group') ?? query.get('group');
  const having = [inPath('with'), ...query.getAll('with')];
  const page = Number(numbered ? last : (query.get('page') ?? 1));
  return {
    q: (query.get('q') ?? '').trim(),
    field: field && fields.has(field) ? field : null,
    // An exact status says more than its family.
    group: status ? null : (STATUS_FAMILIES.find((f) => f.slug === group)?.slug ?? null),
    status,
    with: WITH_GROUPS.map((g) => g.slug).filter((slug) => having.includes(slug)),
    ring: query.get('ring'),
    kind: query.get('kind'),
    evidence: query.get('evidence'),
    sort: SORTS.find((s) => s.slug === query.get('sort'))?.slug ?? 'suggested',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
