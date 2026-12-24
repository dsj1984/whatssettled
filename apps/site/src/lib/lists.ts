import { normalizeAlias, type Problem, problemPath, statementPath } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { questionOf } from './problem-page.ts';
import { headlineOf, leadStatements } from './status.ts';
import { formatDate, withPart } from './text.ts';

export const PAGE_SIZE = 50;
const RECENT_CHANGES = 6;
const QUIET_AFTER_DAYS = 14;

/** One group per kind of evidence on record, strongest disagreement first. */
export const STATUS_GROUPS = [
  {
    slug: 'conflicting',
    name: 'Conflicting claims',
    note: 'Two checked claims with opposite results',
    rules: ['H1'],
  },
  {
    slug: 'disputed',
    name: 'Claimed, and disputed',
    note: 'Someone has raised a problem that is not resolved',
    rules: ['H2'],
  },
  {
    slug: 'accepted',
    name: 'Accepted by the field',
    note: 'A journal, academy or prize body has accepted it',
    rules: ['H3'],
  },
  {
    slug: 'checked-and-read',
    name: 'Claimed, checked and read',
    note: 'Independent computer check and a named expert',
    rules: ['H4'],
  },
  {
    slug: 'read-by-an-expert',
    name: 'Claimed and read by an expert',
    note: 'No independent computer check on record',
    rules: ['H5'],
  },
  {
    slug: 'independently-checked',
    name: 'Claimed and independently checked',
    note: 'No named expert review on record',
    rules: ['H6'],
  },
  {
    slug: 'checked-by-its-authors',
    name: 'Claimed, checked only by its authors',
    note: 'No outside check on record',
    rules: ['H7'],
  },
  { slug: 'not-checked', name: 'Claimed, not checked', note: 'The proof is public', rules: ['H8'] },
  {
    slug: 'not-public',
    name: 'Claimed, not public',
    note: 'There is nothing to check yet',
    rules: ['H9'],
  },
  {
    slug: 'settled-elsewhere',
    name: 'Listed as settled elsewhere',
    note: 'We hold no proof record',
    rules: ['H10'],
  },
  {
    slug: 'open',
    name: 'Open',
    note: 'No live claim of a full proof',
    rules: ['H11', 'H12', 'H14', 'H13'],
  },
] as const;

export interface ProblemItem {
  id: string;
  path: string;
  title: string;
  question: string | null;
  headlines: { label: string | null; text: string }[];
  disagreement: boolean;
  fields: string;
  alsoCalled: string[];
}

export function buildProblemItem(index: SiteIndex, problem: Problem): ProblemItem {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const aliases = index.aliasesByProblem.get(problem.id) ?? [];
  return {
    id: problem.id,
    path: problemPath(problem),
    title: problem.title,
    question: questionOf(index, problem.id),
    headlines: leadStatements(index, problem.id)
      .slice(0, 3)
      .map((s) => ({
        label: statements.length > 1 ? s.label : null,
        text: headlineOf(index, s).headline_text,
      })),
    disagreement: statements.some((s) => index.openDiscrepanciesByStatement.has(s.id)),
    fields: (index.fieldsByProblem.get(problem.id) ?? [])
      .map((f) => must(index.fields, f.field_id).name)
      .join(', '),
    alsoCalled: aliases
      .filter((a) => ['name', 'abbreviation'].includes(a.kind) && a.alias !== problem.title)
      .map((a) => a.alias),
  };
}

/** Featured problems first, then by title. */
export function activeProblems(index: SiteIndex): Problem[] {
  const rank = (p: Problem) => p.featured_rank ?? Number.MAX_SAFE_INTEGER;
  return index.data.problems
    .filter((p) => p.lifecycle === 'active')
    .toSorted((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'en'));
}

export interface BrowseGroup {
  /** Path below /browse, such as "field/mathematics/number-theory". */
  path: string;
  name: string;
  note: string | null;
  problems: Problem[];
}

export function fieldGroups(index: SiteIndex): BrowseGroup[] {
  const problems = activeProblems(index);
  return index.data.fields
    .map((field) => ({
      path: `field/${field.id}`,
      name: field.name,
      note: null,
      problems: problems.filter((p) =>
        (index.fieldsByProblem.get(p.id) ?? []).some((f) => f.field_id === field.id),
      ),
    }))
    .filter((g) => g.problems.length > 0)
    .toSorted((a, b) => b.problems.length - a.problems.length || a.name.localeCompare(b.name));
}

/** Every group is kept, even an empty one, because its page explains what the words mean. */
export function statusGroups(index: SiteIndex): BrowseGroup[] {
  const problems = activeProblems(index).map((problem) => ({
    problem,
    rules: new Set(
      leadStatements(index, problem.id).map((s) => headlineOf(index, s).headline_rule),
    ),
  }));
  return STATUS_GROUPS.map((group) => ({
    path: `status/${group.slug}`,
    name: group.name,
    note: group.note,
    problems: problems
      .filter(({ rules }) => group.rules.some((rule) => rules.has(rule)))
      .map(({ problem }) => problem),
  }));
}

export interface PrizeGroup {
  name: string;
  amount: string | null;
  sourceUrl: string;
  problems: Problem[];
}

export function prizeGroups(index: SiteIndex): PrizeGroup[] {
  const groups = new Map<string, PrizeGroup>();
  for (const prize of index.data.prizes) {
    const problem = must(index.problems, must(index.statements, prize.statement_id).problem_id);
    const amount =
      prize.amount === null
        ? null
        : new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: prize.currency ?? 'USD',
            maximumFractionDigits: 0,
          }).format(prize.amount);
    const key = `${prize.name}|${amount}`;
    const group = groups.get(key) ?? {
      name: prize.name,
      amount,
      sourceUrl: prize.source_url,
      problems: [],
    };
    if (!group.problems.includes(problem)) group.problems.push(problem);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export interface ChangeItem {
  date: string;
  iso: string;
  title: string;
  path: string;
  text: string;
  url: string;
}

export function recentChanges(index: SiteIndex): {
  items: ChangeItem[];
  quietSince: string | null;
} {
  const items = index.data.changes
    .toSorted((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
    .slice(0, RECENT_CHANGES)
    .map((change) => {
      const statement = must(index.statements, change.statement_id);
      const problem = must(index.problems, statement.problem_id);
      const several = (index.statementsByProblem.get(problem.id) ?? []).length > 1;
      return {
        date: formatDate(change.at),
        iso: change.at,
        title: withPart(problem.title, several ? statement.label : null),
        path: statementPath(problem, statement.id),
        text: change.after_text,
        url: change.source_url,
      };
    });
  const newest = items[0];
  const quietFrom = new Date(index.asOf).getTime() - QUIET_AFTER_DAYS * 86_400_000;
  const quiet = newest !== undefined && new Date(newest.iso).getTime() < quietFrom;
  return { items, quietSince: quiet ? newest.date : null };
}

export interface PageSlice<T> {
  items: T[];
  page: number;
  pages: number;
}

/** Always at least one page, so an empty group still has somewhere to say it is empty. */
export function paginate<T>(items: readonly T[], size = PAGE_SIZE): PageSlice<T>[] {
  const pages = Math.max(1, Math.ceil(items.length / size));
  return Array.from({ length: pages }, (_, i) => ({
    items: items.slice(i * size, (i + 1) * size),
    page: i + 1,
    pages,
  }));
}

/** Names, numbers and identifiers a reader might type. The last Lean segment also counts. */
export function searchTerms(index: SiteIndex, problem: Problem): string[] {
  const aliases = (index.aliasesByProblem.get(problem.id) ?? []).flatMap((a) =>
    a.kind === 'lean_name' ? [a.alias, a.alias.split('.').at(-1) ?? a.alias] : [a.alias],
  );
  return [...new Set([problem.id, problem.title, ...aliases].map(normalizeAlias))];
}
