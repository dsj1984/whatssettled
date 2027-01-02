import {
  type Actor,
  type Claim,
  compareText,
  DISCREPANCY_TYPES,
  type Discrepancy,
  HEADLINE_RULES,
  NOT_MEDICAL_ADVICE,
  type Position as PositionRow,
  type Problem,
  problemPath,
  SITE_ORIGIN,
  type Statement,
  type StatementStatus,
  shortHash,
  statementPath,
} from '@whatssettled/core';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { currentPositions, listDisagreements } from '../lib/disagreements.ts';
import { activeProblems } from '../lib/lists.ts';
import { papersOf } from '../lib/papers.ts';
import { rowState } from '../lib/row-state.ts';
import { headlineOf, leadStatements } from '../lib/status.ts';
import { buildPacks, packsFor } from '../packs/build.ts';
import { buildRefs, type EntryOf } from './build-refs.ts';
import { checkProblem, checkRow } from './check.ts';
import type {
  ChangeItem,
  ClaimOut,
  DiscrepancyItem,
  Position,
  ProblemItem,
  ProblemOut,
  SourceItem,
  StatementOut,
} from './contract.ts';
import { domainItems, fieldItems } from './fields.ts';
import { bitsFile, ROWS_PER_FILE, rowsFile, toBits } from './lists.ts';
import type { ListMeta, LongLists, Meta, ShortLists } from './stored.ts';

const problemUrl = (problem: Problem) => `${SITE_ORIGIN}${problemPath(problem)}`;
const statementUrl = (problem: Problem, id: string) =>
  `${SITE_ORIGIN}${statementPath(problem, id)}`;

function headlineOut(status: StatementStatus) {
  return { rule: status.headline_rule, text: status.headline_text };
}

export function positionOut(index: SiteIndex, row: PositionRow): Position {
  const upstream = row.derived_from_position
    ? must(index.positions, row.derived_from_position)
    : null;
  const version = index.recordVersions.get(row.source_record_version_id ?? '');
  return {
    source: row.source_id,
    said_by: row.said_by && actorName(index, row.said_by),
    value: row.value,
    original_word: row.original_word,
    independent: upstream === null,
    derived_from: upstream?.source_id ?? null,
    derived_version: upstream ? (version?.derived_version ?? null) : null,
    match_rule: row.match_rule,
    source_url: row.source_url,
    asserted_at: row.asserted_at,
    observed_at: row.observed_at,
  };
}

function discrepancyTypes(index: SiteIndex, statementIds: readonly string[]) {
  const open = statementIds.flatMap((id) => index.openDiscrepanciesByStatement.get(id) ?? []);
  return [...new Set(open.map((row) => row.type))].sort(compareText);
}

const actorName = (index: SiteIndex, id: string): Actor['name'] => must(index.actors, id).name;

function vectorOut(index: SiteIndex, status: StatementStatus): StatementOut['vector'] {
  return Object.fromEntries(
    Object.entries(status.vector_json).map(([dimension, cell]) => [
      dimension,
      cell && {
        value: cell.value,
        entries: cell.entries.map((entry) => ({
          ...entry,
          actor_name: actorName(index, entry.actor_id),
        })),
      },
    ]),
  ) as StatementOut['vector'];
}

function statementOut(index: SiteIndex, problem: Problem, statement: Statement): StatementOut {
  const status = headlineOf(index, statement);
  return {
    id: statement.id,
    problem: problem.id,
    role: statement.role,
    label: statement.label,
    url: statementUrl(problem, statement.id),
    headline: headlineOut(status),
    best_claim: status.best_claim_id,
    vector: vectorOut(index, status),
    positions: currentPositions(index, statement.id).map((row) => positionOut(index, row)),
    discrepancies: discrepancyTypes(index, [statement.id]),
    claims: (index.claimLinksByStatement.get(statement.id) ?? []).map((link) => ({
      claim: link.claim_id,
      effect: link.effect,
      match_rule: link.match_rule,
    })),
    versions: (index.versionsByStatement.get(statement.id) ?? []).map((version) => ({
      id: version.id,
      kind: version.kind,
      language: version.language,
      body: version.body,
      lean_name: version.lean_name,
      license_spdx: version.license_spdx,
      source_url: typeof version.context_json.url === 'string' ? version.context_json.url : null,
      created_at: version.created_at,
    })),
    relations: (index.relationsByStatement.get(statement.id) ?? []).map(({ relation }) => ({
      from_statement: relation.from_statement,
      to_statement: relation.to_statement,
      kind: relation.kind,
    })),
    prizes: (index.prizesByStatement.get(statement.id) ?? []).map(
      ({ statement_id: _, ...prize }) => prize,
    ),
  };
}

function claimOut(index: SiteIndex, claim: Claim, url: string): ClaimOut {
  const { state, level, disputed } = must(index.evaluated, claim.id);
  return {
    id: claim.id,
    kind: claim.kind,
    title: claim.title,
    url,
    claimed_at: claim.claimed_at,
    not_shown: claim.not_shown,
    source_url: claim.source_url,
    state,
    level,
    disputed,
    actors: (index.actorsByClaim.get(claim.id) ?? []).map(({ actor_id, role }) => ({
      id: actor_id,
      name: actorName(index, actor_id),
      role,
    })),
    statements: (index.statementsByClaim.get(claim.id) ?? []).map((link) => ({
      statement: link.statement_id,
      version: link.statement_version_id,
      effect: link.effect,
      match_rule: link.match_rule,
    })),
    evidence: (index.evidenceByClaim.get(claim.id) ?? []).map(({ claim_id: _, ...row }) => row),
    assertions: (index.assertionsByClaim.get(claim.id) ?? []).map(({ claim_id: _, ...row }) => ({
      ...row,
      actor_name: actorName(index, row.actor_id),
    })),
    reviews: (index.reviewsByClaim.get(claim.id) ?? []).map(({ claim_id: _, ...row }) => ({
      ...row,
      reviewer_name: actorName(index, row.reviewer_id),
    })),
  };
}

function shortStatus(index: SiteIndex, problem: Problem): ProblemItem['short_status'] {
  const { text, note } = rowState(index, problem);
  return { text, note };
}

function problemItem(index: SiteIndex, problem: Problem): ProblemItem {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const fields = (index.fieldsByProblem.get(problem.id) ?? []).map((row) => row.field_id);
  const first = must(index.fields, fields[0] ?? '');
  return {
    id: problem.id,
    title: problem.title,
    url: problemUrl(problem),
    fields,
    tier: first.tier,
    caution: index.medical.has(problem.id) ? NOT_MEDICAL_ADVICE : null,
    headlines: leadStatements(index, problem.id).map((statement) => ({
      statement: statement.id,
      label: statement.label,
      ...headlineOut(headlineOf(index, statement)),
    })),
    short_status: shortStatus(index, problem),
    statements: statements.length,
    discrepancies: discrepancyTypes(
      index,
      statements.map((statement) => statement.id),
    ),
  };
}

function problemOut(index: SiteIndex, problem: Problem): ProblemOut {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const firstStatement = new Map<string, string>();
  for (const { id } of statements) {
    for (const { claim_id } of index.claimLinksByStatement.get(id) ?? []) {
      if (!firstStatement.has(claim_id)) firstStatement.set(claim_id, id);
    }
  }
  return {
    ...problemItem(index, problem),
    aliases: (index.aliasesByProblem.get(problem.id) ?? []).map(({ alias, kind }) => ({
      alias,
      kind,
    })),
    statements: statements.map((statement) => statementOut(index, problem, statement)),
    claims: [...firstStatement].map(([claimId, statementId]) =>
      claimOut(index, must(index.claims, claimId), statementUrl(problem, statementId)),
    ),
    papers: papersOf(index, problem.id).map(({ paper, link }) => ({
      title: paper.title,
      kind: paper.kind,
      url: paper.url,
      version_date: paper.version_date,
      withdrawn: paper.withdrawn,
      authors: paper.authors_json,
      match_rule: link.match_rule,
      says: link.says,
      conditional: link.conditional,
      quote: link.quote,
      read_by: link.read_by,
      read_at: link.read_at,
      statements: link.statement_ids_json,
    })),
  };
}

function placeOf(index: SiteIndex, statementId: string) {
  const statement = must(index.statements, statementId);
  const problem = must(index.problems, statement.problem_id);
  return {
    problem: { id: problem.id, title: problem.title, url: problemUrl(problem) },
    statement: statement.id,
    label: statement.label,
    url: statementUrl(problem, statement.id),
  };
}

function discrepancyItem(index: SiteIndex, row: Discrepancy): DiscrepancyItem {
  const claim = index.claims.get(row.right_ref);
  return {
    id: row.id,
    type: row.type,
    ...placeOf(index, row.statement_id),
    left: row.left_position ? positionOut(index, must(index.positions, row.left_position)) : null,
    right: claim
      ? { claim: claim.id, title: claim.title, source_url: claim.source_url }
      : positionOut(index, must(index.positions, row.right_ref)),
    first_seen: row.first_seen,
  };
}

/** Older ones are in the download. This keeps the file small enough to read on a request. */
const MAX_CHANGES = 5000;

function changeItems(index: SiteIndex): ChangeItem[] {
  return index.data.changes
    .toSorted((a, b) => compareText(b.at, a.at) || compareText(a.id, b.id))
    .slice(0, MAX_CHANGES)
    .map(({ statement_id, ...change }) => ({ ...change, ...placeOf(index, statement_id) }));
}

function sourceItems(index: SiteIndex): SourceItem[] {
  const counts = new Map<string, number>();
  for (const { source_id, gone_at } of index.data.source_records) {
    if (gone_at === null) counts.set(source_id, (counts.get(source_id) ?? 0) + 1);
  }
  return index.data.sources
    .filter((source) => source.state !== 'hidden')
    .map((source) => {
      const run = index.runsBySource.get(source.id)?.[0];
      return {
        id: source.id,
        name: source.name,
        home_url: source.home_url,
        kind: source.kind,
        state: source.state,
        license_spdx: source.license_spdx,
        license_note: source.license_note,
        attribution: source.attribution,
        copies_from: source.upstream_id,
        records: counts.get(source.id) ?? 0,
        last_run: run
          ? {
              finished_at: run.finished_at,
              outcome: run.outcome,
              upstream_version: run.upstream_version,
            }
          : null,
      };
    });
}

function* shortLists(lists: ShortLists): Generator<ApiFile> {
  for (const name of ['changes', 'sources', 'domains', 'fields'] as const) {
    for (const row of lists[name]) checkRow(name, row);
    yield [`${name}.json`, JSON.stringify(lists[name])];
  }
}

type Filter<T> = [name: string, values: readonly string[], has: (row: T, value: string) => boolean];

function* longList<K extends keyof LongLists>(
  name: K,
  rows: readonly LongLists[K][],
  filters: readonly Filter<LongLists[K]>[],
): Generator<ApiFile> {
  for (const row of rows) checkRow(name, row);
  for (let file = 0; file * ROWS_PER_FILE < rows.length; file += 1) {
    const part = rows.slice(file * ROWS_PER_FILE, (file + 1) * ROWS_PER_FILE);
    yield [rowsFile(name, file), JSON.stringify(part)];
  }
  for (const [filter, values, has] of filters) {
    for (const [i, value] of values.entries()) {
      const bits = toBits(rows.length, (row) => has(rows[row] as LongLists[K], value));
      yield [bitsFile(name, filter, i), bits];
    }
  }
}

/** A file of the API: its path below API_FILES, and its content. */
export type ApiFile = [path: string, content: string | Uint8Array];

/**
 * Every file of the API, one at a time, because all of them together can be
 * larger than memory. Each answer is checked against the published schema.
 * `entryOf` gives what an adapter reads from a source record, for the ones that
 * are not matched to a problem.
 */
export function* buildApiFiles(
  index: SiteIndex,
  entryOf: EntryOf,
  code: string,
): Generator<ApiFile> {
  const active = activeProblems(index);
  const discrepancies = new Map(index.data.discrepancies.map((row) => [row.id, row]));
  const problemRows = active.map((problem) => problemItem(index, problem));
  const discrepancyRows = listDisagreements(index).map(({ id }) =>
    discrepancyItem(index, must(discrepancies, id)),
  );
  const short: ShortLists = {
    changes: changeItems(index),
    sources: sourceItems(index),
    domains: domainItems(index),
    fields: fieldItems(index),
  };
  const problemFilters: Filter<ProblemItem>[] = [
    [
      'field',
      index.data.fields.map((field) => field.id),
      (row, id) => row.fields.some((each) => each === id || each.startsWith(`${id}/`)),
    ],
    ['headline', HEADLINE_RULES, (row, rule) => row.headlines.some((each) => each.rule === rule)],
  ];
  const discrepancyFilters: Filter<DiscrepancyItem>[] = [
    ['type', DISCREPANCY_TYPES, (row, type) => row.type === type],
    [
      'source',
      short.sources.map((source) => source.id),
      ({ left, right }, id) => left?.source === id || ('source' in right && right.source === id),
    ],
  ];
  const metaOf = <T>(rows: readonly T[], filters: readonly Filter<T>[]): ListMeta => ({
    total: rows.length,
    filters: Object.fromEntries(filters.map(([name, values]) => [name, values])),
  });

  const problemOf = (id: string) => {
    const problem = problemOut(index, must(index.problems, id));
    checkProblem(problem);
    return problem;
  };
  const ids = active.map((problem) => problem.id);
  const refs = buildRefs(index, entryOf);
  const keys = [...refs.keys()];
  const targetsOf = (key: string) => must(refs, key);
  const packs = { problems: packsFor(ids, problemOf), refs: packsFor(keys, targetsOf) };

  const contents: [string, string][] = [];
  const parts = [
    longList('problems', problemRows, problemFilters),
    longList('discrepancies', discrepancyRows, discrepancyFilters),
    buildPacks('problems', packs.problems, ids, problemOf),
    buildPacks('refs', packs.refs, keys, targetsOf),
    shortLists(short),
  ];
  for (const part of parts) {
    for (const [path, content] of part) {
      contents.push([path, shortHash(content)]);
      yield [path, content];
    }
  }
  const meta: Meta = {
    // The code is part of it, because it also decides what an answer looks like.
    build: shortHash(JSON.stringify([code, index.asOf, contents])),
    data_as_of: index.asOf,
    packs,
    lists: {
      problems: metaOf(problemRows, problemFilters),
      discrepancies: metaOf(discrepancyRows, discrepancyFilters),
    },
  };
  yield ['meta.json', JSON.stringify(meta)];
}
