import type { z } from 'zod';
import * as records from './records.ts';

/**
 * How a table is split into files, so that a daily diff stays readable:
 * - `single`: one file
 * - `source`: one file per source
 * - `hash`: sixteen files, by the first hex digit of the key's SHA-256
 * - `source-hash`: both
 */
export type Partition = 'single' | 'source' | 'hash' | 'source-hash';

interface TableDefinition {
  readonly schema: z.ZodObject;
  /** Primary key columns. */
  readonly key: readonly string[];
  /** Records are the permanent history. Derived rows are rebuilt on every run. */
  readonly kind: 'record' | 'derived';
  readonly partition: Partition;
}

/** Every table, in an order where a table follows the ones it mostly refers to. */
export const TABLES = {
  sources: { schema: records.source, key: ['id'], kind: 'record', partition: 'single' },
  runs: { schema: records.run, key: ['id'], kind: 'record', partition: 'source' },
  snapshots: { schema: records.snapshot, key: ['sha256'], kind: 'record', partition: 'source' },
  source_records: {
    schema: records.sourceRecord,
    key: ['id'],
    kind: 'record',
    partition: 'source-hash',
  },
  source_record_versions: {
    schema: records.sourceRecordVersion,
    key: ['id'],
    kind: 'record',
    partition: 'source-hash',
  },
  fields: { schema: records.field, key: ['id'], kind: 'record', partition: 'single' },
  problems: { schema: records.problem, key: ['id'], kind: 'record', partition: 'hash' },
  problem_fields: {
    schema: records.problemField,
    key: ['problem_id', 'field_id'],
    kind: 'record',
    partition: 'hash',
  },
  aliases: {
    schema: records.alias,
    key: ['problem_id', 'norm', 'kind'],
    kind: 'record',
    partition: 'hash',
  },
  statements: { schema: records.statement, key: ['id'], kind: 'record', partition: 'hash' },
  statement_versions: {
    schema: records.statementVersion,
    key: ['id'],
    kind: 'record',
    partition: 'hash',
  },
  actors: { schema: records.actor, key: ['id'], kind: 'record', partition: 'single' },
  claims: { schema: records.claim, key: ['id'], kind: 'record', partition: 'hash' },
  claim_actors: {
    schema: records.claimActor,
    key: ['claim_id', 'actor_id', 'role'],
    kind: 'record',
    partition: 'hash',
  },
  claim_statements: {
    schema: records.claimStatement,
    key: ['claim_id', 'statement_version_id'],
    kind: 'record',
    partition: 'hash',
  },
  evidence: { schema: records.evidence, key: ['id'], kind: 'record', partition: 'hash' },
  reviews: { schema: records.review, key: ['id'], kind: 'record', partition: 'single' },
  assertions: { schema: records.assertion, key: ['id'], kind: 'record', partition: 'hash' },
  positions: { schema: records.position, key: ['id'], kind: 'record', partition: 'source-hash' },
  relations: {
    schema: records.relation,
    key: ['from_statement', 'to_statement', 'kind'],
    kind: 'record',
    partition: 'hash',
  },
  match_decisions: {
    schema: records.matchDecision,
    key: ['id'],
    kind: 'record',
    partition: 'single',
  },
  prizes: { schema: records.prize, key: ['id'], kind: 'record', partition: 'single' },
  papers: { schema: records.paper, key: ['id'], kind: 'record', partition: 'source' },
  paper_problems: {
    schema: records.paperProblem,
    key: ['paper_id', 'problem_id'],
    kind: 'record',
    partition: 'single',
  },
  explanations: { schema: records.explanation, key: ['id'], kind: 'record', partition: 'hash' },
  questions: {
    schema: records.question,
    key: ['problem_id', 'language'],
    kind: 'record',
    partition: 'hash',
  },
  computer_checks: {
    schema: records.computerCheck,
    key: ['problem_id'],
    kind: 'record',
    partition: 'single',
  },
  outcomes: {
    schema: records.outcome,
    key: ['problem_id'],
    kind: 'record',
    partition: 'single',
  },
  part_sentences: {
    schema: records.partSentence,
    key: ['statement_id'],
    kind: 'record',
    partition: 'single',
  },
  news: { schema: records.news, key: ['problem_id'], kind: 'record', partition: 'single' },
  guesses: {
    schema: records.guess,
    key: ['problem_id', 'kind'],
    kind: 'record',
    partition: 'single',
  },
  corrections: { schema: records.correction, key: ['id'], kind: 'record', partition: 'single' },
  discrepancies: {
    schema: records.discrepancy,
    key: ['id'],
    kind: 'derived',
    partition: 'single',
  },
  statement_status: {
    schema: records.statementStatus,
    key: ['statement_id'],
    kind: 'derived',
    partition: 'hash',
  },
  changes: { schema: records.change, key: ['id'], kind: 'derived', partition: 'hash' },
} as const satisfies Record<string, TableDefinition>;

export type TableName = keyof typeof TABLES;
export type Row<T extends TableName> = z.infer<(typeof TABLES)[T]['schema']>;
/** One array per table: everything the site needs to build. */
export type Dataset = { [T in TableName]: Row<T>[] };

export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

export function emptyDataset(): Dataset {
  return Object.fromEntries(TABLE_NAMES.map((name) => [name, []])) as unknown as Dataset;
}

/** The primary key as one string. */
export function rowKey<T extends TableName>(table: T, row: Row<T>): string {
  const values = row as Record<string, unknown>;
  return TABLES[table].key.map((column) => String(values[column])).join(' ');
}
