import {
  answeredProblems,
  type Dataset,
  MINOR_SOURCES,
  medicalProblems,
  type Statement,
} from '@whatssettled/core';
import { isArticle, linksOf, partsOf, wordingOf } from './pack.ts';
import type { ExplainState } from './state.ts';
import type { CurrentVersions } from './versions.ts';

/** On this day everything well known that we had was explained. What came later is recent. */
const SINCE = '2026-12-27T00:00:00Z';
/** So that one large new list cannot use up the money of a month at once. */
const MAX_PER_RUN = 75;

/** Rules by which a claimed proof counts as settled on the site, next to what lists say. */
const PROVED_RULES: ReadonlySet<string> = new Set(['H3', 'H4', 'H6']);
const WAS_SETTLED =
  /^(?:Settled,|Proved|Disproved|Listed as settled|A (?:dis)?proof is claimed\. Computer|A (?:dis)?proof is claimed and independently)/;

export interface RecentProblem {
  readonly problem_id: string;
  /** Articles about it that its source names, besides those in its list of references. */
  readonly links: readonly string[];
}

/**
 * Problems that the runs of every two weeks explain, most wanted first: questions that were
 * settled since `SINCE`, then new ones that have a Wikipedia article of their own, which is
 * how we tell that people look them up. Those of long lists come last. A problem stays here
 * after it has a text, because its answer is written from the same articles.
 */
export function recentProblems(data: Dataset, versions: CurrentVersions): RecentProblem[] {
  const medical = medicalProblems(data);
  const settled = newlySettled(data);
  const statementsOf = new Map<string, Statement[]>();
  for (const row of data.statements) {
    const list = statementsOf.get(row.problem_id);
    if (list) list.push(row);
    else statementsOf.set(row.problem_id, [row]);
  }
  const records = new Map(data.source_records.map((row) => [row.id, row]));
  const found: (RecentProblem & { readonly rank: number; readonly created_at: string })[] = [];
  for (const { id, title, lifecycle, created_at } of data.problems) {
    const isNew = created_at >= SINCE;
    if (lifecycle !== 'active' || medical.has(id) || !(isNew || settled.has(id))) continue;
    const parts = partsOf(id, { statements: statementsOf.get(id) ?? [] }, versions);
    if (parts.length === 0) continue;
    const links = new Set<string>();
    const sources = new Set<string>();
    for (const { version } of parts) {
      const record = versions.recordVersions.get(version.source_record_version_id ?? '');
      const source = records.get(record?.source_record_id ?? '');
      if (source) sources.add(source.source_id);
      const { article } = record?.fields_json ?? {};
      const { facts } = version.context_json;
      const named = [
        source?.url,
        typeof article === 'string'
          ? `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(' ', '_'))}`
          : null,
        ...(Array.isArray(facts) ? facts.map((fact) => (fact as { url?: unknown }).url) : []),
      ];
      for (const link of named) if (typeof link === 'string' && isArticle(link)) links.add(link);
    }
    const references = linksOf(title, parts, versions);
    const hasArticle = links.size > 0 || references.some(isArticle);
    // A text needs more to go by than the one sentence that a list gives.
    const canExplain = hasArticle || references.length > 0 || wordingOf(parts) === 'formal';
    if (settled.has(id) ? !canExplain : !hasArticle) continue;
    const isMinor = [...sources].every((source) => MINOR_SOURCES.has(source));
    found.push({
      problem_id: id,
      links: [...links],
      rank: (settled.has(id) ? 0 : 1) + (isMinor ? 2 : 0),
      created_at,
    });
  }
  return found
    .sort((a, b) => a.rank - b.rank || (a.created_at < b.created_at ? -1 : 1))
    .map(({ problem_id, links }) => ({ problem_id, links }));
}

/** The recent problems that this run may start on. */
export function pickRecent(
  data: Pick<Dataset, 'explanations'>,
  state: ExplainState,
  recent: readonly RecentProblem[],
): ReadonlySet<string> {
  const done = new Set(
    [...data.explanations, ...state.items, ...state.dropped].map((row) => row.problem_id),
  );
  const waiting = recent.map((each) => each.problem_id).filter((id) => !done.has(id));
  return new Set(waiting.slice(0, MAX_PER_RUN));
}

/** Leaves out a problem that had a text before it was settled: that one was paid for already. */
function newlySettled(data: Dataset): ReadonlySet<string> {
  const answered = answeredProblems(data);
  const rules = new Map(data.statement_status.map((row) => [row.statement_id, row.headline_rule]));
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const settledAt = new Map<string, string>();
  for (const { statement_id, at, before_text } of data.changes) {
    const statement = statements.get(statement_id);
    if (at < SINCE || statement?.role !== 'main' || statement.lifecycle !== 'active') continue;
    if (before_text === null || WAS_SETTLED.test(before_text)) continue;
    const { problem_id } = statement;
    if (answered.has(problem_id) || PROVED_RULES.has(rules.get(statement_id) ?? '')) {
      settledAt.set(problem_id, at);
    }
  }
  for (const { problem_id, created_at } of data.explanations) {
    if (created_at < (settledAt.get(problem_id) ?? '')) settledAt.delete(problem_id);
  }
  return new Set(settledAt.keys());
}
