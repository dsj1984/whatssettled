import {
  type Dataset,
  normalizeAlias,
  type Place,
  type Row,
  rowKey,
  slugify,
  versionNumber,
} from '@whatssettled/core';
import type { Entry } from './entries.ts';
import { wordingHash } from './groups.ts';
import type { Ledgers } from './problems.ts';

/** One page with one statement, as a source asks for it. */
export interface Page {
  /** What the ledgers know the problem and its statement by. It decides both numbers. */
  readonly key: string;
  /** What the ledgers know pages by that are now part of this one. Their addresses lead here. */
  readonly absorbs?: readonly string[];
  readonly title: string;
  /** What the one statement is called. */
  readonly label: string;
  readonly names: readonly Pick<Row<'aliases'>, 'alias' | 'kind'>[];
  /** All of one tier. */
  readonly places: readonly Place[];
  /** The record that words the statement. */
  readonly wording: Entry;
}

export type PageTables = Pick<
  Dataset,
  'problems' | 'statements' | 'statement_versions' | 'aliases' | 'problem_fields' | 'fields'
>;

/** Keys of pages made here. Those of numbered problems and Lean files start otherwise. */
const PREFIXES = ['finding:', 'page:'];

/**
 * Brings the rows of these pages up to date, over the rows that `resolveProblems` made,
 * and leaves those as they are. A page that is no longer asked for is taken down and
 * keeps its number, so it comes back under the same address. One that joined another points there.
 */
export function writePages(
  data: PageTables,
  pages: readonly Page[],
  ledgers: Ledgers,
  now: string,
): PageTables {
  const problems = new Map(data.problems.map((row) => [row.id, row]));
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const aliases = new Map(data.aliases.map((row) => [rowKey('aliases', row), row]));
  const fields = new Map(data.fields.map((row) => [row.id, row]));
  const versionsOf = new Map<string, Row<'statement_versions'>[]>();
  for (const row of data.statement_versions) {
    const versions = versionsOf.get(row.statement_id);
    if (versions) versions.push(row);
    else versionsOf.set(row.statement_id, [row]);
  }
  /** Where each problem belongs now, which replaces where it was. */
  const placed = new Map<string, string[]>();
  const absorbedBy = new Map<string, { problem_id: string; statement_id: string }>();

  for (const { key, absorbs = [], title, label, names, places, wording } of pages) {
    const problem_id = ledgers.problem.issue(key, now);
    const statement_id = ledgers.statement.issue(key, now);
    for (const old of absorbs) absorbedBy.set(old, { problem_id, statement_id });
    problems.set(problem_id, {
      id: problem_id,
      slug: slugify(title),
      title,
      lifecycle: 'active',
      successor_id: null,
      featured_rank: null,
      created_at: problems.get(problem_id)?.created_at ?? now,
    });
    statements.set(statement_id, {
      id: statement_id,
      problem_id,
      role: 'main',
      label,
      sort: 0,
      lifecycle: 'active',
      successor_id: null,
    });
    for (const { alias, kind } of names) {
      const row = { problem_id, alias, norm: normalizeAlias(alias), kind };
      if (row.norm !== '') aliases.set(rowKey('aliases', row), row);
    }
    for (const row of places.flatMap(({ rows }) => rows)) fields.set(row.id, row);
    placed.set(problem_id, [...new Set(places.flatMap(({ rows }) => rows.at(-1)?.id ?? []))]);
    versionsOf.set(
      statement_id,
      withWording(wording, statement_id, versionsOf.get(statement_id) ?? []),
    );
  }

  for (const { id, issued_for } of ledgers.problem.entries) {
    const row = problems.get(id);
    if (!PREFIXES.some((prefix) => issued_for.startsWith(prefix))) continue;
    if (placed.has(id) || !row) continue;
    const own = statements.get(ledgers.statement.find(issued_for) ?? '');
    const into = absorbedBy.get(issued_for);
    if (into) {
      problems.set(id, { ...row, lifecycle: 'merged', successor_id: into.problem_id });
      if (own) {
        statements.set(own.id, { ...own, lifecycle: 'merged', successor_id: into.statement_id });
      }
      continue;
    }
    if (row.lifecycle !== 'active') continue;
    problems.set(id, { ...row, lifecycle: 'removed' });
    // A page has one statement, issued for the same key.
    if (own) statements.set(own.id, { ...own, lifecycle: 'removed' });
  }
  return {
    problems: [...problems.values()],
    statements: [...statements.values()],
    statement_versions: [...versionsOf.values()].flat(),
    aliases: [...aliases.values()],
    fields: [...fields.values()],
    problem_fields: [
      ...data.problem_fields.filter((row) => !placed.has(row.problem_id)),
      ...[...placed].flatMap(([problem_id, ids]) =>
        ids.map((field_id) => ({ problem_id, field_id })),
      ),
    ],
  };
}

/** The fields with a problem in them or below them. One that lost its last problem goes. */
export function usedFields({
  fields,
  problem_fields,
}: Pick<PageTables, 'fields' | 'problem_fields'>): Row<'fields'>[] {
  const rows = new Map(fields.map((row) => [row.id, row]));
  const used = new Set<string>();
  for (const { field_id } of problem_fields) {
    for (let id: string | null = field_id; id !== null; id = rows.get(id)?.parent_id ?? null)
      used.add(id);
  }
  return fields.filter(({ id }) => used.has(id));
}

/**
 * The wordings of a statement, with the one it has now as the newest. A source can go back
 * to an earlier text. That gets a new number, and the row it had goes, since each text has one.
 * Details beside an unchanged text are replaced in place, and so is a text in our own words
 * for a question that stays the same.
 */
function withWording(
  entry: Entry,
  statement_id: string,
  versions: readonly Row<'statement_versions'>[],
): Row<'statement_versions'>[] {
  const [input] = entry.facts.statements;
  const norm_hash = wordingHash(entry);
  const byAge = versions.toSorted((a, b) => versionNumber(a) - versionNumber(b));
  const newest = byAge.at(-1);
  if (!input) return byAge;
  const context_json = { ...input.context_json, url: entry.record.url };
  if (newest?.norm_hash === norm_hash) {
    const body = input.context_json.our_words === true ? input.body : newest.body;
    return [...byAge.slice(0, -1), { ...newest, body, context_json }];
  }
  const version: Row<'statement_versions'> = {
    id: `${statement_id}.v${newest ? versionNumber(newest) + 1 : 1}`,
    statement_id,
    kind: input.kind,
    language: input.language,
    body: input.body,
    norm_hash,
    lean_name: null,
    context_json,
    translates_id: null,
    source_record_version_id: entry.version.id,
    license_spdx: input.license_spdx,
    created_at: entry.version.observed_at,
  };
  return [...byAge.filter((row) => row.norm_hash !== norm_hash), version];
}
