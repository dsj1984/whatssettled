import * as core from '@whatssettled/core';
import { type SQL, sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  real,
  type SQLiteTable,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core';

// SPEC 3.8 as Drizzle tables. Column names and enum values come from the row
// schemas in @whatssettled/core. After a change here, run
// `pnpm --filter @whatssettled/db schema:generate` to update schema.sql.

/** A text column typed by its allowed words. */
function words<V extends string>(values: readonly V[]) {
  return text({ enum: values as readonly [V, ...V[]] });
}

/** A CHECK constraint that allows only the listed words, or null in a nullable column. */
function oneOf(name: string, column: AnySQLiteColumn, values: readonly string[]) {
  const list: SQL = sql.raw(values.map((value) => `'${value}'`).join(', '));
  return check(name, sql`${column} IN (${list})`);
}

const { source, run, problem, alias, statement, statementVersion, actor, claim } = core;
const { claimActor, evidence: evidenceRow, relation, matchDecision } = core;
const { explanation, question, computerCheck, outcome, partSentence } = core;

export const sources = sqliteTable(
  'sources',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    home_url: text().notNull(),
    license_spdx: text(),
    license_note: text(),
    attribution: text().notNull(),
    kind: words(source.shape.kind.options).notNull(),
    upstream_id: text().references((): AnySQLiteColumn => sources.id),
    stale_after_h: integer().notNull(),
    adapter_kind: words(source.shape.adapter_kind.options).notNull(),
    mode: words(source.shape.mode.options).notNull(),
    cadence: words(core.CADENCES),
    state: words(source.shape.state.options).notNull(),
  },
  (t) => [
    oneOf('sources_kind', t.kind, source.shape.kind.options),
    oneOf('sources_adapter_kind', t.adapter_kind, source.shape.adapter_kind.options),
    oneOf('sources_cadence', t.cadence, core.CADENCES),
    oneOf('sources_mode', t.mode, source.shape.mode.options),
    oneOf('sources_state', t.state, source.shape.state.options),
  ],
);

export const runs = sqliteTable(
  'runs',
  {
    id: text().primaryKey(),
    source_id: text()
      .notNull()
      .references(() => sources.id),
    started_at: text().notNull(),
    finished_at: text(),
    outcome: words(run.shape.outcome.options).notNull(),
    upstream_version: text(),
    parser_version: text().notNull(),
    counts_json: text({ mode: 'json' }).$type<core.Run['counts_json']>().notNull(),
    error: text(),
  },
  (t) => [oneOf('runs_outcome', t.outcome, run.shape.outcome.options)],
);

export const snapshots = sqliteTable('snapshots', {
  sha256: text().primaryKey(),
  run_id: text()
    .notNull()
    .references(() => runs.id),
  source_id: text()
    .notNull()
    .references(() => sources.id),
  r2_key: text().notNull(),
  url: text().notNull(),
  bytes: integer().notNull(),
  fetched_at: text().notNull(),
});

export const source_records = sqliteTable(
  'source_records',
  {
    id: text().primaryKey(),
    source_id: text()
      .notNull()
      .references(() => sources.id),
    native_id: text().notNull(),
    url: text().notNull(),
    first_seen: text().notNull(),
    last_seen: text().notNull(),
    gone_at: text(),
  },
  (t) => [unique().on(t.source_id, t.native_id)],
);

export const source_record_versions = sqliteTable(
  'source_record_versions',
  {
    id: text().primaryKey(),
    source_record_id: text()
      .notNull()
      .references(() => source_records.id),
    content_hash: text().notNull(),
    snapshot_sha256: text().references(() => snapshots.sha256),
    run_id: text()
      .notNull()
      .references(() => runs.id),
    title: text(),
    fields_json: text({ mode: 'json' }).$type<core.JsonObject>().notNull(),
    derived_from: text(),
    derived_version: text(),
    observed_at: text().notNull(),
  },
  (t) => [
    unique().on(t.source_record_id, t.content_hash),
    index('ix_srv_record').on(t.source_record_id, t.observed_at),
  ],
);

export const fields = sqliteTable(
  'fields',
  {
    id: text().primaryKey(),
    parent_id: text().references((): AnySQLiteColumn => fields.id),
    name: text().notNull(),
    scheme_code: text(),
    openalex_id: text(),
    tier: words(core.TIERS).notNull(),
  },
  (t) => [oneOf('fields_tier', t.tier, core.TIERS)],
);

export const problems = sqliteTable(
  'problems',
  {
    id: text().primaryKey(),
    slug: text().notNull(),
    title: text().notNull(),
    lifecycle: words(problem.shape.lifecycle.options).notNull(),
    successor_id: text().references((): AnySQLiteColumn => problems.id),
    featured_rank: integer(),
    created_at: text().notNull(),
  },
  (t) => [oneOf('problems_lifecycle', t.lifecycle, problem.shape.lifecycle.options)],
);

export const problem_fields = sqliteTable(
  'problem_fields',
  {
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    field_id: text()
      .notNull()
      .references(() => fields.id),
  },
  (t) => [primaryKey({ columns: [t.problem_id, t.field_id] })],
);

export const aliases = sqliteTable(
  'aliases',
  {
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    alias: text().notNull(),
    norm: text().notNull(),
    kind: words(alias.shape.kind.options).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.problem_id, t.norm, t.kind] }),
    oneOf('aliases_kind', t.kind, alias.shape.kind.options),
    index('ix_alias_norm').on(t.norm),
  ],
);

export const statements = sqliteTable(
  'statements',
  {
    id: text().primaryKey(),
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    role: words(statement.shape.role.options).notNull(),
    label: text().notNull(),
    sort: integer().notNull(),
    lifecycle: words(statement.shape.lifecycle.options).notNull(),
    successor_id: text().references((): AnySQLiteColumn => statements.id),
  },
  (t) => [
    oneOf('statements_role', t.role, statement.shape.role.options),
    oneOf('statements_lifecycle', t.lifecycle, statement.shape.lifecycle.options),
    index('ix_stmt_problem').on(t.problem_id, t.sort),
  ],
);

export const statement_versions = sqliteTable(
  'statement_versions',
  {
    id: text().primaryKey(),
    statement_id: text()
      .notNull()
      .references(() => statements.id),
    kind: words(statementVersion.shape.kind.options).notNull(),
    language: text().notNull(),
    body: text(),
    norm_hash: text().notNull(),
    lean_name: text(),
    context_json: text({ mode: 'json' }).$type<core.JsonObject>().notNull(),
    translates_id: text().references((): AnySQLiteColumn => statement_versions.id),
    source_record_version_id: text().references(() => source_record_versions.id),
    license_spdx: text(),
    created_at: text().notNull(),
  },
  (t) => [
    oneOf('statement_versions_kind', t.kind, statementVersion.shape.kind.options),
    unique().on(t.statement_id, t.kind, t.language, t.norm_hash),
    index('ix_sv_statement').on(t.statement_id, t.kind),
    index('ix_sv_lean').on(t.lean_name),
    index('ix_sv_hash').on(t.norm_hash),
  ],
);

export const actors = sqliteTable(
  'actors',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    kind: words(actor.shape.kind.options).notNull(),
    url: text(),
    operator_id: text().references((): AnySQLiteColumn => actors.id),
  },
  (t) => [oneOf('actors_kind', t.kind, actor.shape.kind.options)],
);

export const claims = sqliteTable(
  'claims',
  {
    id: text().primaryKey(),
    kind: words(claim.shape.kind.options).notNull(),
    title: text().notNull(),
    claimed_at: text(),
    not_shown: text(),
    source_url: text().notNull(),
    source_record_id: text().references(() => source_records.id),
    supersedes_id: text().references((): AnySQLiteColumn => claims.id),
  },
  (t) => [oneOf('claims_kind', t.kind, claim.shape.kind.options)],
);

export const claim_actors = sqliteTable(
  'claim_actors',
  {
    claim_id: text()
      .notNull()
      .references(() => claims.id),
    actor_id: text()
      .notNull()
      .references(() => actors.id),
    role: words(claimActor.shape.role.options).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.claim_id, t.actor_id, t.role] }),
    oneOf('claim_actors_role', t.role, claimActor.shape.role.options),
  ],
);

export const claim_statements = sqliteTable(
  'claim_statements',
  {
    claim_id: text()
      .notNull()
      .references(() => claims.id),
    statement_version_id: text()
      .notNull()
      .references(() => statement_versions.id),
    effect: text().notNull(),
    match_rule: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.claim_id, t.statement_version_id] }),
    index('ix_cs_version').on(t.statement_version_id),
  ],
);

export const evidence = sqliteTable(
  'evidence',
  {
    id: text().primaryKey(),
    claim_id: text()
      .notNull()
      .references(() => claims.id),
    kind: words(evidenceRow.shape.kind.options).notNull(),
    url: text().notNull(),
    version_ref: text(),
    external_id: text(),
    details_json: text({ mode: 'json' }).$type<core.JsonObject>().notNull(),
    stance: words(evidenceRow.shape.stance.options).notNull(),
  },
  (t) => [
    oneOf('evidence_kind', t.kind, evidenceRow.shape.kind.options),
    oneOf('evidence_stance', t.stance, evidenceRow.shape.stance.options),
    index('ix_ev_claim').on(t.claim_id),
    index('ix_ev_external').on(t.external_id),
  ],
);

export const reviews = sqliteTable('reviews', {
  id: text().primaryKey(),
  claim_id: text()
    .notNull()
    .references(() => claims.id),
  reviewer_id: text()
    .notNull()
    .references(() => actors.id),
  scope: text().notNull(),
  url: text().notNull(),
  reviewed_at: text(),
});

export const assertions = sqliteTable(
  'assertions',
  {
    id: text().primaryKey(),
    claim_id: text().references(() => claims.id),
    statement_version_id: text().references(() => statement_versions.id),
    // Checked in code, so that a new dimension needs no migration.
    dimension: words(core.DIMENSION_NAMES).notNull(),
    value: text().notNull(),
    actor_id: text()
      .notNull()
      .references(() => actors.id),
    method: words(core.METHODS).notNull(),
    method_detail: text(),
    evidence_id: text().references(() => evidence.id),
    review_id: text().references(() => reviews.id),
    source_record_version_id: text().references(() => source_record_versions.id),
    source_url: text().notNull(),
    asserted_at: text(),
    observed_at: text().notNull(),
  },
  (t) => [
    oneOf('assertions_method', t.method, core.METHODS),
    check(
      'assertions_subject',
      sql`${t.claim_id} IS NOT NULL OR ${t.statement_version_id} IS NOT NULL`,
    ),
    index('ix_as_claim').on(t.claim_id, t.dimension, t.observed_at),
  ],
);

export const positions = sqliteTable(
  'positions',
  {
    id: text().primaryKey(),
    statement_id: text()
      .notNull()
      .references(() => statements.id),
    source_id: text()
      .notNull()
      .references(() => sources.id),
    value: text().notNull(),
    original_word: text().notNull(),
    match_rule: text().notNull(),
    said_by: text().references(() => actors.id),
    derived_from_position: text().references((): AnySQLiteColumn => positions.id),
    source_record_version_id: text().references(() => source_record_versions.id),
    source_url: text().notNull(),
    asserted_at: text(),
    observed_at: text().notNull(),
  },
  (t) => [index('ix_pos_statement').on(t.statement_id, t.source_id, t.observed_at)],
);

export const relations = sqliteTable(
  'relations',
  {
    from_statement: text()
      .notNull()
      .references(() => statements.id),
    to_statement: text()
      .notNull()
      .references(() => statements.id),
    kind: words(relation.shape.kind.options).notNull(),
    evidence_url: text(),
    decided_by: text().notNull(),
    decided_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.from_statement, t.to_statement, t.kind] }),
    oneOf('relations_kind', t.kind, relation.shape.kind.options),
    index('ix_rel_to').on(t.to_statement, t.kind),
  ],
);

export const match_decisions = sqliteTable(
  'match_decisions',
  {
    id: text().primaryKey(),
    left_ref: text().notNull(),
    right_ref: text().notNull(),
    score: real().notNull(),
    signals_json: text({ mode: 'json' }).$type<core.JsonObject>().notNull(),
    state: words(matchDecision.shape.state.options).notNull(),
    decided_by: text().references(() => actors.id),
    decided_at: text(),
  },
  (t) => [oneOf('match_decisions_state', t.state, matchDecision.shape.state.options)],
);

export const prizes = sqliteTable('prizes', {
  id: text().primaryKey(),
  statement_id: text()
    .notNull()
    .references(() => statements.id),
  name: text().notNull(),
  amount: integer(),
  currency: text(),
  body_id: text().references(() => actors.id),
  source_url: text().notNull(),
});

export const papers = sqliteTable('papers', {
  id: text().primaryKey(),
  source_id: text()
    .notNull()
    .references(() => sources.id),
  kind: words(core.PAPER_KINDS).notNull(),
  title: text().notNull(),
  authors_json: text({ mode: 'json' }).$type<string[]>().notNull(),
  url: text().notNull(),
  version_date: text().notNull(),
  withdrawn: integer({ mode: 'boolean' }).notNull(),
  found_at: text().notNull(),
});

export const paper_problems = sqliteTable(
  'paper_problems',
  {
    paper_id: text()
      .notNull()
      .references(() => papers.id),
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    match_rule: words(core.paperProblem.shape.match_rule.options).notNull(),
    says: words(core.PAPER_SAYS),
    conditional: integer({ mode: 'boolean' }).notNull(),
    statement_ids_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    quote: text(),
    read_by: text(),
    read_at: text(),
  },
  (t) => [
    primaryKey({ columns: [t.paper_id, t.problem_id] }),
    index('ix_pp_problem').on(t.problem_id),
    oneOf('paper_problems_rule', t.match_rule, core.paperProblem.shape.match_rule.options),
    oneOf('paper_problems_says', t.says, core.PAPER_SAYS),
  ],
);

export const explanations = sqliteTable(
  'explanations',
  {
    id: text().primaryKey(),
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    language: text().notNull(),
    version: integer().notNull(),
    body_json: text({ mode: 'json' }).$type<core.ExplanationBody>().notNull(),
    citations_json: text({ mode: 'json' }).$type<core.Citation[]>().notNull(),
    based_on_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    state: words(explanation.shape.state.options).notNull(),
    model: text(),
    prompt_version: text(),
    reviewer_id: text().references(() => actors.id),
    created_at: text().notNull(),
  },
  (t) => [
    unique().on(t.problem_id, t.language, t.version),
    oneOf('explanations_state', t.state, explanation.shape.state.options),
  ],
);

export const questions = sqliteTable(
  'questions',
  {
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    language: text().notNull(),
    text: text().notNull(),
    based_on_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    state: words(question.shape.state.options).notNull(),
    model: text().notNull(),
    prompt_version: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.problem_id, t.language] }),
    oneOf('questions_state', t.state, question.shape.state.options),
  ],
);

export const computer_checks = sqliteTable(
  'computer_checks',
  {
    problem_id: text()
      .primaryKey()
      .references(() => problems.id),
    kind: words(computerCheck.shape.kind.options).notNull(),
    object: text().notNull(),
    based_on_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    state: words(computerCheck.shape.state.options).notNull(),
    model: text().notNull(),
    prompt_version: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [
    oneOf('computer_checks_kind', t.kind, computerCheck.shape.kind.options),
    oneOf('computer_checks_state', t.state, computerCheck.shape.state.options),
  ],
);

export const outcomes = sqliteTable(
  'outcomes',
  {
    problem_id: text()
      .primaryKey()
      .references(() => problems.id),
    explanation_id: text()
      .notNull()
      .references(() => explanations.id),
    body_json: text({ mode: 'json' }).$type<core.Outcome['body_json']>().notNull(),
    citations_json: text({ mode: 'json' }).$type<core.Citation[]>().notNull(),
    based_on_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    state: words(outcome.shape.state.options).notNull(),
    model: text().notNull(),
    prompt_version: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [oneOf('outcomes_state', t.state, outcome.shape.state.options)],
);

export const part_sentences = sqliteTable(
  'part_sentences',
  {
    statement_id: text()
      .primaryKey()
      .references(() => statements.id),
    text: text().notNull(),
    based_on_json: text({ mode: 'json' }).$type<string[]>().notNull(),
    state: words(partSentence.shape.state.options).notNull(),
    model: text().notNull(),
    prompt_version: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [oneOf('part_sentences_state', t.state, partSentence.shape.state.options)],
);

export const news = sqliteTable('news', {
  problem_id: text()
    .primaryKey()
    .references(() => problems.id),
  dated: text().notNull(),
  text: text().notNull(),
  source_title: text().notNull(),
  source_url: text().notNull(),
  created_at: text().notNull(),
});

export const guesses = sqliteTable(
  'guesses',
  {
    problem_id: text()
      .notNull()
      .references(() => problems.id),
    kind: words(core.guess.shape.kind.options).notNull(),
    best: integer().notNull(),
    earliest: integer().notNull(),
    latest: integer().notNull(),
    confidence: integer().notNull(),
    evidence: words(core.guess.shape.evidence.options).notNull(),
    quotes_json: text({ mode: 'json' }).$type<core.Guess['quotes_json']>().notNull(),
    model: text().notNull(),
    prompt_version: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.problem_id, t.kind] }),
    oneOf('guesses_kind', t.kind, core.guess.shape.kind.options),
    oneOf('guesses_evidence', t.evidence, core.guess.shape.evidence.options),
  ],
);

export const corrections = sqliteTable('corrections', {
  id: text().primaryKey(),
  subject_ref: text().notNull(),
  what_was_wrong: text().notNull(),
  what_changed: text().notNull(),
  reported_url: text(),
  corrected_at: text().notNull(),
});

export const discrepancies = sqliteTable(
  'discrepancies',
  {
    id: text().primaryKey(),
    statement_id: text()
      .notNull()
      .references(() => statements.id),
    type: words(core.DISCREPANCY_TYPES).notNull(),
    left_position: text().references(() => positions.id),
    right_ref: text().notNull(),
    first_seen: text().notNull(),
    closed_at: text(),
    rule_version: integer().notNull(),
  },
  (t) => [index('ix_dis_open').on(t.closed_at, t.type)],
);

export const statement_status = sqliteTable('statement_status', {
  statement_id: text()
    .primaryKey()
    .references(() => statements.id),
  headline_rule: text().notNull(),
  headline_text: text().notNull(),
  best_claim_id: text().references(() => claims.id),
  vector_json: text({ mode: 'json' }).$type<core.StatusVector>().notNull(),
  rule_version: integer().notNull(),
});

export const changes = sqliteTable(
  'changes',
  {
    id: text().primaryKey(),
    statement_id: text()
      .notNull()
      .references(() => statements.id),
    at: text().notNull(),
    kind: words(core.change.shape.kind.options).notNull(),
    before_text: text(),
    after_text: text().notNull(),
    source_url: text().notNull(),
  },
  (t) => [index('ix_chg_at').on(t.at)],
);

/** Every table by name. A column that differs from the row schema is a type error here. */
export const tables = {
  sources,
  runs,
  snapshots,
  source_records,
  source_record_versions,
  fields,
  problems,
  problem_fields,
  aliases,
  statements,
  statement_versions,
  actors,
  claims,
  claim_actors,
  claim_statements,
  evidence,
  reviews,
  assertions,
  positions,
  relations,
  match_decisions,
  prizes,
  papers,
  paper_problems,
  explanations,
  questions,
  computer_checks,
  outcomes,
  part_sentences,
  news,
  guesses,
  corrections,
  discrepancies,
  statement_status,
  changes,
} satisfies {
  [T in core.TableName]: SQLiteTable & { $inferSelect: core.Row<T> };
};
