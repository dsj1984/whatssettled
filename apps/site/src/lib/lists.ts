import {
  type Change,
  factsOf,
  minorProblems,
  type Problem,
  problemPath,
  type Statement,
  topicOf,
} from '@whatssettled/core';
import type { CatalogEntry } from '../explore/build.ts';
import { isFoldable } from '../explore/series.ts';
import { type ExploreState, MAX_LIST_PAGES, PAGE_SIZE } from '../explore/state.ts';
import type { FieldCount, Row } from '../explore/view.ts';
import { areaOf } from './areas.ts';
import { whatHappened } from './change-text.ts';
import { must, type SiteIndex } from './dataset.ts';
import { authorsOf, buildFinding } from './finding.ts';
import { isGoodForAi } from './good-for-ai.ts';
import { isListed } from './listed.ts';
import { isMovement, type OwnReason, ownReason } from './movement.ts';
import { perIndex } from './per-index.ts';
import { explanationOf, questionOf } from './problem-page.ts';
import { disagreementNote, rowState } from './row-state.ts';
import { SEARCH_NAMES } from './search-names.ts';
import { seriesOf } from './series.ts';
import { actorName, headlineOf, isOpen, leadStatements } from './status.ts';
import { STATUS_FAMILIES, STATUS_GROUPS, WITH_GROUPS, type WithSlug } from './status-groups.ts';
import { FAMILY_NOTES, kindOf, statusOfRule } from './status-kinds.ts';
import { formatDate, inlineToText, withPart } from './text.ts';

/** Other names that a row shows. Search knows them all. */
const MOST_NAMES = 2;
const QUIET_AFTER_DAYS = 14;
const TOP_WITHIN_DAYS = 30;

/** The groups that the main parts of a problem fall in, in the order of STATUS_GROUPS. */
function statusesOf(index: SiteIndex, problem: Problem): number[] {
  const groups = leadStatements(index, problem.id).map((s) =>
    STATUS_GROUPS.indexOf(statusOfRule(headlineOf(index, s).headline_rule)),
  );
  return [...new Set(groups)].sort((a, b) => a - b);
}

function isDisputedBySources(index: SiteIndex, problem: Problem): boolean {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  return statements.some((s) => index.openDiscrepanciesByStatement.has(s.id));
}

export function buildRow(index: SiteIndex, problem: Problem): Row {
  const aliases = index.aliasesByProblem.get(problem.id) ?? [];
  const question = questionOf(index, problem.id);
  const by = isListed(index, problem) ? null : authorsOf(index, problem);
  const fields = index.fieldsByProblem.get(problem.id) ?? [];
  const [first] = fields;
  return {
    id: problem.id,
    path: problemPath(problem),
    title: inlineToText(problem.title),
    question: question && inlineToText(question),
    by,
    statuses: statusesOf(index, problem),
    state: rowState(index, problem),
    disagreement: disagreementNote(index, problem),
    fields: fields.map((f) => must(index.fields, f.field_id).name),
    area: areaOf(first?.field_id)?.slug ?? null,
    science: first?.field_id.split('/')[0] ?? null,
    alsoCalled: aliases
      .filter(
        (a) =>
          ['name', 'abbreviation'].includes(a.kind) && a.alias !== problem.title && a.alias !== by,
      )
      .map((a) => a.alias)
      .slice(0, MOST_NAMES),
  };
}

/** Numbers inside a title count as numbers, so 9 comes before 10. */
const byTitle = new Intl.Collator('en', { numeric: true });

/** A list short enough that everything on it is well known. */
const WELL_KNOWN = 'solved-conjectures';
/** One page for each common disease, which readers look for by name. */
const COMMON_DISEASES = 'medlineplus';

function isOnList(index: SiteIndex, problem: Problem, source: string): boolean {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  return statements.some((s) =>
    (index.positionsByStatement.get(s.id) ?? []).some((p) => p.source_id === source),
  );
}

/**
 * The order "Suggested": featured problems, then explained ones, then famous conjectures
 * that are settled, then common diseases and those with a question, then by title. After those come the many
 * entries of one list, such as planets, and last the questions that few people know.
 */
export const activeProblems = perIndex((index): Problem[] => {
  const minor = minorProblems(index.data);
  const interest = (p: Problem) => {
    if (isOnList(index, p, COMMON_DISEASES)) return 1;
    if (minor.has(p.id)) return -2;
    if (explanationOf(index, p.id)) return 3;
    if (isOnList(index, p, WELL_KNOWN)) return 2;
    if (questionOf(index, p.id)) return 1;
    return isFoldable(seriesOf(index, p)) ? -1 : 0;
  };
  const rank = (p: Problem) => p.featured_rank ?? Number.MAX_SAFE_INTEGER - interest(p);
  return index.data.problems
    .filter((p) => p.lifecycle === 'active')
    .map((problem) => ({ problem, rank: rank(problem) }))
    .sort((a, b) => a.rank - b.rank || byTitle.compare(a.problem.title, b.problem.title))
    .map(({ problem }) => problem);
});

export interface BrowseGroup {
  /** Path below /browse, such as "field/mathematics/number-theory". */
  path: string;
  name: string;
  note: string | null;
  /** What the filters show on this list. */
  filter: Partial<ExploreState>;
  problems: Problem[];
}

export const everything = perIndex(
  (index): BrowseGroup => ({
    path: '',
    name: 'All problems',
    note: null,
    filter: {},
    problems: activeProblems(index),
  }),
);

/** The fields of a problem and every field above them. */
export function fieldsWithParents(index: SiteIndex, problem: Problem): Set<string> {
  const ids = new Set<string>();
  for (const { field_id } of index.fieldsByProblem.get(problem.id) ?? []) {
    for (let id: string | null = field_id; id !== null; id = must(index.fields, id).parent_id) {
      ids.add(id);
    }
  }
  return ids;
}

/** Fields with at least one problem, largest first. A field includes the ones below it. */
export const fieldGroups = perIndex((index): BrowseGroup[] => {
  const problems = new Map<string, Problem[]>();
  for (const problem of activeProblems(index)) {
    for (const id of fieldsWithParents(index, problem)) {
      const list = problems.get(id);
      if (list) list.push(problem);
      else problems.set(id, [problem]);
    }
  }
  return [...problems]
    .map(([id, list]) => ({
      path: `field/${id}`,
      name: must(index.fields, id).name,
      note: null,
      filter: { field: id },
      problems: list,
    }))
    .toSorted((a, b) => b.problems.length - a.problems.length || a.name.localeCompare(b.name));
});

export const fieldCounts = perIndex((index): FieldCount[] => {
  return fieldGroups(index).map(({ filter, name, problems }) => {
    const id = filter.field ?? '';
    const parent = must(index.fields, id).parent_id;
    return { id, name, parent, area: areaOf(id)?.slug ?? null, count: problems.length };
  });
});

const withStatuses = perIndex((index) =>
  activeProblems(index).map((problem) => ({ problem, statuses: statusesOf(index, problem) })),
);

/** Every group is kept, even an empty one, because its page explains what the words mean. */
export const statusGroups = perIndex((index): BrowseGroup[] => {
  const problems = withStatuses(index);
  return STATUS_GROUPS.map((group, i) => ({
    path: `status/${group.slug}`,
    name: group.name,
    note: kindOf(group).note,
    filter: { status: group.slug },
    problems: problems.filter(({ statuses }) => statuses.includes(i)).map((p) => p.problem),
  }));
});

export const familyGroups = perIndex((index): BrowseGroup[] => {
  return STATUS_FAMILIES.map(({ slug, name, groups }) => ({
    path: `group/${slug}`,
    name,
    note: FAMILY_NOTES[slug] ?? null,
    filter: { group: slug },
    problems: withStatuses(index)
      .filter(({ statuses }) => statuses.some((i) => groups.includes(STATUS_GROUPS[i]?.slug ?? '')))
      .map(({ problem }) => problem),
  }));
});

/** What the filters beside a list offer. */
export interface Offered {
  /** How many problems each field has, with the other filters of the list on. */
  fields: FieldCount[];
  /** Statuses that nothing in the list has. */
  empty: Set<string>;
}

/** The same numbers that `Catalog.explore` gives the browser for this list. */
export const offeredIn = (() => {
  const known = new WeakMap<BrowseGroup, Offered>();
  return (index: SiteIndex, group: BrowseGroup): Offered => {
    const before = known.get(group);
    if (before) return before;
    const { field = null, status = null, group: family = null } = group.filter;
    const all = fieldCounts(index);
    // A filter does not narrow its own choices, or nobody could change it.
    let fields = all;
    if (field === null && group.problems.length < activeProblems(index).length) {
      const counts = new Map<string, number>();
      for (const id of group.problems.flatMap((p) => [...fieldsWithParents(index, p)])) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      fields = all.map((each) => ({ ...each, count: counts.get(each.id) ?? 0 }));
    }
    const inList = new Set(group.problems);
    const seen = new Set(
      withStatuses(index)
        .filter(({ problem }) => status !== null || family !== null || inList.has(problem))
        .flatMap(({ statuses }) => statuses),
    );
    const empty = new Set(STATUS_GROUPS.filter((_, i) => !seen.has(i)).map(({ slug }) => slug));
    const offered = { fields, empty };
    known.set(group, offered);
    return offered;
  };
})();

function having(index: SiteIndex, problem: Problem, slug: WithSlug): boolean {
  if (slug === 'a-disagreement') return isDisputedBySources(index, problem);
  if (slug === 'an-explanation') return explanationOf(index, problem.id) !== null;
  if (slug === 'good-for-ai') return isGoodForAi(index, problem);
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  return statements.some((s) => index.prizesByStatement.has(s.id));
}

export const withGroups = perIndex((index): BrowseGroup[] => {
  return WITH_GROUPS.map(({ slug, name, note }) => ({
    path: `with/${slug}`,
    name,
    note,
    filter: { with: [slug] },
    problems: activeProblems(index).filter((p) => having(index, p, slug)),
  }));
});

/** Everything a reader might search or filter by, in the order "Suggested". */
export function catalogEntries(
  index: SiteIndex,
  fields: readonly { id: string }[],
): CatalogEntry[] {
  const place = new Map(fields.map((field, i) => [field.id, i]));
  const shared = sharedEndings(index);
  const changedAt = new Map<string, string>();
  for (const { statement_id, at } of index.data.changes) {
    const { problem_id } = must(index.statements, statement_id);
    if (at > (changedAt.get(problem_id) ?? '')) changedAt.set(problem_id, at);
  }
  return activeProblems(index).map((problem) => ({
    row: buildRow(index, problem),
    names: searchTerms(index, problem, shared),
    about: searchAbout(index, problem),
    text: searchText(index, problem),
    fields: [...fieldsWithParents(index, problem)].map((id) => place.get(id) ?? 0),
    having: WITH_GROUPS.reduce(
      (bits, { slug }, i) => (having(index, problem, slug) ? bits | (1 << i) : bits),
      0,
    ),
    series: seriesOf(index, problem),
    changedAt: changedAt.get(problem.id) ?? null,
  }));
}

export interface PrizeLine {
  name: string;
  amount: string | null;
  url: string;
}

/** The prizes for any part of a problem, each once. */
export function prizesOf(index: SiteIndex, problem: Problem): PrizeLine[] {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const lines = new Map<string, PrizeLine>();
  for (const prize of statements.flatMap((s) => index.prizesByStatement.get(s.id) ?? [])) {
    const amount =
      prize.amount === null
        ? null
        : new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: prize.currency ?? 'USD',
            maximumFractionDigits: 0,
          }).format(prize.amount);
    lines.set(`${prize.name}|${amount}`, { name: prize.name, amount, url: prize.source_url });
  }
  return [...lines.values()];
}

export interface ChangeItem {
  id: string;
  date: string;
  iso: string;
  title: string;
  /** The top of the problem's page, also when the change is about one part of it. */
  path: string;
  text: string;
  url: string;
  /** How well it is checked now: the icon of a status and its words. */
  state: { icon: string; text: string };
  /** The whole fields it is in, such as `mathematics`. */
  sciences: string[];
}

const newestFirst = (a: Change, b: Change) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id);

/** The page still calls these open, but the news is that somebody claims an answer. */
const CLAIMS: Readonly<Record<string, string>> = {
  H14: 'Claimed',
  H15: 'Claimed, not checked',
};

function changeState(index: SiteIndex, statement: Statement): ChangeItem['state'] {
  const { headline_rule } = headlineOf(index, statement);
  const claimed = CLAIMS[headline_rule];
  if (claimed) return { icon: 'not-checked', text: claimed };
  const { slug, short } = statusOfRule(headline_rule);
  return { icon: slug, text: short };
}

const sciencesOf = (index: SiteIndex, problem: Problem): string[] =>
  [...fieldsWithParents(index, problem)].filter((id) => !id.includes('/'));

function changeItem(index: SiteIndex, change: Change): ChangeItem {
  const statement = must(index.statements, change.statement_id);
  const problem = must(index.problems, statement.problem_id);
  const several = (index.statementsByProblem.get(problem.id) ?? []).length > 1;
  return {
    id: change.id,
    date: formatDate(change.at),
    iso: change.at,
    title: withPart(problem.title, several ? statement.label : null),
    path: problemPath(problem),
    text: whatHappened(index, change),
    url: change.source_url,
    state: changeState(index, statement),
    sciences: sciencesOf(index, problem),
  };
}

const newsOf = perIndex((index): ChangeItem[] =>
  index.data.changes
    .toSorted(newestFirst)
    .filter((change) => isMovement(index, change))
    .map((change) => changeItem(index, change)),
);

/**
 * What happened in the world, newest first, in all fields or in some whole ones. Our own
 * updates are in `ownUpdates`.
 */
export function recentChanges(
  index: SiteIndex,
  most: number,
  fields?: readonly string[],
): {
  items: ChangeItem[];
  quietSince: string | null;
} {
  const items = newsOf(index)
    .filter(({ sciences }) => !fields || sciences.some((id) => fields.includes(id)))
    .slice(0, most);
  const newest = items[0];
  const quietFrom = new Date(index.asOf).getTime() - QUIET_AFTER_DAYS * 86_400_000;
  const quiet = newest !== undefined && new Date(newest.iso).getTime() < quietFrom;
  return { items, quietSince: quiet ? newest.date : null };
}

const WEEK = 7 * 86_400_000;

/** What happened in the world in the last seven days, newest first. */
export const latestChanges = (index: SiteIndex): ChangeItem[] => {
  const from = Date.parse(index.asOf) - WEEK;
  return newsOf(index).filter(({ iso }) => Date.parse(iso) >= from);
};

/** The first of each area, in the same order, then the rest. */
function areasInTurn<T extends { recent: boolean; area: string | undefined }>(items: T[]): T[] {
  const seen = new Set<string>();
  const firsts = items.filter(({ recent, area }) => {
    if (!recent || !area || seen.has(area)) return false;
    seen.add(area);
    return true;
  });
  return [...firsts, ...items.filter((item) => !firsts.includes(item))];
}

/**
 * The few changes for the home page, newest first and one per problem. Each area with recent
 * news has one before any area has two. Within that, those that took a problem out of "Open" go
 * before newer ones that only add a claim nobody has checked.
 */
export function topChanges(index: SiteIndex, most: number): ChangeItem[] {
  const recentFrom = new Date(index.asOf).getTime() - TOP_WITHIN_DAYS * 86_400_000;
  const seen = new Set<string>();
  const latest = index.data.changes
    .toSorted(newestFirst)
    .filter((change) => isMovement(index, change))
    .flatMap((change) => {
      const statement = must(index.statements, change.statement_id);
      if (seen.has(statement.problem_id)) return [];
      seen.add(statement.problem_id);
      const { id, title } = must(index.problems, statement.problem_id);
      const recent = Date.parse(change.at) >= recentFrom;
      const moved = recent && !isOpen(headlineOf(index, statement).headline_rule);
      const area = areaOf(index.fieldsByProblem.get(id)?.[0]?.field_id)?.slug;
      return [{ change, recent, moved, area, title }];
    });
  return areasInTurn(latest.toSorted((a, b) => Number(b.moved) - Number(a.moved)))
    .slice(0, most)
    .toSorted((a, b) => newestFirst(a.change, b.change))
    .map(({ change, title }) => ({ ...changeItem(index, change), title }));
}

export interface OwnUpdate {
  reason: OwnReason;
  date: string;
  iso: string;
  /** What the status said before. */
  before: string | null;
  /** What most of them say now. */
  after: string;
  /** How many other new wordings there are. */
  others: number;
  total: number;
  /** A few of the problems. */
  examples: ChangeItem[];
}

const MOST_EXAMPLES = 3;

/** Statuses that changed because of our own work. Those that said the same are one entry a day. */
export function ownUpdates(index: SiteIndex): OwnUpdate[] {
  const own = index.data.changes
    .toSorted(newestFirst)
    .filter((change) => !isMovement(index, change));
  const groups = Map.groupBy(own, (change) =>
    JSON.stringify([ownReason(index, change), change.at.slice(0, 10), change.before_text]),
  );
  return [...groups.values()]
    .flatMap((changes): OwnUpdate[] => {
      const wordings = [...Map.groupBy(changes, (change) => change.after_text).values()];
      const [first] = wordings.toSorted((a, b) => b.length - a.length)[0] ?? [];
      if (!first) return [];
      return [
        {
          reason: ownReason(index, first),
          date: formatDate(first.at),
          iso: first.at.slice(0, 10),
          before: first.before_text,
          after: first.after_text,
          others: wordings.length - 1,
          total: changes.length,
          examples: changes.slice(0, MOST_EXAMPLES).map((change) => changeItem(index, change)),
        },
      ];
    })
    .toSorted((a, b) => b.iso.localeCompare(a.iso) || b.total - a.total);
}

export interface PageSlice<T> {
  items: T[];
  page: number;
  pages: number;
}

/**
 * Always at least one page, so an empty group still has somewhere to say it is empty.
 * Pages past the limit are counted and not returned.
 */
export function paginate<T>(items: readonly T[], size = PAGE_SIZE): PageSlice<T>[] {
  const pages = Math.max(1, Math.ceil(items.length / size));
  return Array.from({ length: Math.min(pages, MAX_LIST_PAGES) }, (_, i) => ({
    items: items.slice(i * size, (i + 1) * size),
    page: i + 1,
    pages,
  }));
}

const leanEnding = (name: string) => name.split('.').at(-1) ?? name;

/**
 * Names, numbers and identifiers a reader might type. The end of a Lean name also
 * counts, unless other problems share it: many end in a word such as "prime".
 */
function searchTerms(index: SiteIndex, problem: Problem, shared: ReadonlySet<string>): string[] {
  // A page that joined this one is still found by its number and its names.
  const merged = index.mergedInto.get(problem.id) ?? [];
  const aliases = [problem, ...merged].flatMap(({ id }) => index.aliasesByProblem.get(id) ?? []);
  const endings = aliases
    .filter((a) => a.kind === 'lean_name')
    .map((a) => leanEnding(a.alias))
    .filter((ending) => !shared.has(ending));
  return [
    ...new Set([
      problem.id,
      problem.title,
      ...merged.flatMap(({ id, title }) => [id, title]),
      ...aliases.map((a) => a.alias),
      ...endings,
      ...namesInTopic(index, problem),
      ...[problem, ...merged].flatMap(({ id }) => SEARCH_NAMES[id] ?? []),
    ]),
  ];
}

/** What a topic lists, when a reader who knows the exact name of an entry should find it. */
function namesInTopic(index: SiteIndex, problem: Problem): string[] {
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  const wording = index.versionsByStatement.get(statement?.id ?? '')?.at(-1);
  const topic = wording ? topicOf(wording.context_json) : null;
  if (!topic?.findable) return [];
  return topic.lists.flatMap(({ entries }) => entries.map(({ name }) => name));
}

function sharedEndings(index: SiteIndex): Set<string> {
  const owner = new Map<string, string>();
  const shared = new Set<string>();
  for (const { alias, kind, problem_id } of index.data.aliases) {
    if (kind !== 'lean_name') continue;
    const ending = leanEnding(alias);
    if ((owner.get(ending) ?? problem_id) !== problem_id) shared.add(ending);
    owner.set(ending, problem_id);
  }
  return shared;
}

/** Its question, its parts, and the name that studies of it use. */
function searchAbout(index: SiteIndex, problem: Problem): string {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const question = questionOf(index, problem.id);
  // Papers seldom name an effect as readers know it, and the studies that repeat them do.
  const finding = buildFinding(index, problem);
  return [
    question ? inlineToText(question) : '',
    finding?.says?.text ?? '',
    // Of many pages alike, each has the same label.
    ...(isFoldable(seriesOf(index, problem)) ? [] : statements)
      .map((s) => s.label)
      .filter((label) => !PLAIN_LABELS.has(label)),
  ].join(' ');
}

/** What a page with one part calls it. Says nothing about the page. */
const PLAIN_LABELS = new Set(['The claim', 'The theorem', 'The question', 'The conjecture']);
/** Longer facts are lists of names or numbers. */
const LONGEST_FACT = 1000;

/** What its sources say, its fields, who claimed or checked it, the explanation, and its repeats. */
function searchText(index: SiteIndex, problem: Problem): string {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const claims = statements.flatMap((s) => index.claimLinksByStatement.get(s.id) ?? []);
  const people = claims.flatMap(({ claim_id }) => [
    ...(index.actorsByClaim.get(claim_id) ?? []),
    ...(index.assertionsByClaim.get(claim_id) ?? []),
  ]);
  const explanation = explanationOf(index, problem.id);
  const written = explanation
    ? [...explanation.what_is_asked, ...explanation.why_it_matters].map(({ text }) => text)
    : [];
  const wordings = statements.flatMap((s) => index.versionsByStatement.get(s.id)?.at(-1) ?? []);
  // Of many pages alike, each says the same about another name, and the name is in the title.
  const said = isFoldable(seriesOf(index, problem))
    ? []
    : wordings.flatMap(({ kind, body, context_json }) => [
        kind === 'natural' ? (body ?? '') : '',
        ...factsOf(context_json)
          .map(({ value }) => value)
          .filter((value) => /\p{L}{3}/u.test(value) && value.length <= LONGEST_FACT),
      ]);
  return [
    ...said,
    ...(buildFinding(index, problem)?.repeats ?? []).map((study) => study.title),
    ...(index.fieldsByProblem.get(problem.id) ?? []).map(
      (f) => must(index.fields, f.field_id).name,
    ),
    ...new Set(people.map((p) => actorName(index, p.actor_id))),
    ...written.map(inlineToText),
  ].join(' ');
}
