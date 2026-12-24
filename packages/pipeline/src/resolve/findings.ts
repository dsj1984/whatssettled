import {
  asksWhatToTake,
  compareText,
  type Dataset,
  isDimensionValue,
  isMedicalSubject,
  normalizeAlias,
  type Row,
  rowKey,
  slugify,
  versionNumber,
} from '@whatssettled/core';
import { z } from 'zod';
import { type Entry, sameRef } from './entries.ts';
import { wordingHash } from './groups.ts';
import type { Ledgers } from './problems.ts';

/** The list of repeated studies that every page about a finding is built on. */
export const FINDINGS_ANCHOR = 'flora';
/** Says in plain words what some of the papers found. */
const DESCRIPTIONS = 'fred';
/** Says which subject a paper belongs to. */
const SUBJECTS = 'openalex';

/** What the ledgers know a finding by, for the problem and for its one statement. */
export function findingKey(entry: Entry): string {
  return `finding:${entry.record.native_id}`;
}

type FindingTables = Pick<
  Dataset,
  'problems' | 'statements' | 'statement_versions' | 'aliases' | 'problem_fields' | 'fields'
>;

export interface FindingsReport {
  readonly listed: number;
  /** Papers without a page, by the reason. */
  readonly heldBack: Readonly<Record<string, number>>;
}

/** The fields that are open, by their number in OpenAlex. Which are next is in SPEC 4.11. */
const FIELDS: Readonly<Record<string, { id: string; name: string }>> = {
  '14': { id: 'business', name: 'Business and management' },
  '18': { id: 'decision-sciences', name: 'Decision sciences' },
  '20': { id: 'economics', name: 'Economics and finance' },
  '32': { id: 'psychology', name: 'Psychology' },
  '33': { id: 'social-sciences', name: 'Social sciences' },
};
/** OpenAlex files the study of the mind through the brain under neuroscience. */
const COGNITIVE_NEUROSCIENCE = '2805';
const PSYCHOLOGY = '32';
/** Pages about health need rules of their own first: immunology to veterinary medicine. */
const HEALTH: readonly string[] = ['24', '27', '29', '30', '34', '35', '36'];

const subjectsSchema = z.array(
  z.object({ field: z.string(), subfield: z.string(), name: z.string() }),
);
type Subject = z.output<typeof subjectsSchema>[number];

type Place = { readonly rows: readonly Row<'fields'>[] } | { readonly heldBack: string };

/** The field and subfield of a paper, or why it has no page yet. */
export function placeOf(subjects: readonly Subject[]): Place {
  const [first] = subjects;
  if (!first) return { heldBack: 'no subject known' };
  if (HEALTH.includes(first.field)) return { heldBack: 'health' };
  for (const { field, subfield, name } of subjects) {
    const number = subfield === COGNITIVE_NEUROSCIENCE ? PSYCHOLOGY : field;
    const parent = FIELDS[number];
    if (!parent) continue;
    const common = { scheme_code: null, tier: 'empirical' } as const;
    const id = `${parent.id}/${slugify(name)}`;
    return {
      rows: [
        { ...common, ...parent, parent_id: null, openalex_id: `fields/${number}` },
        { ...common, id, name, parent_id: parent.id, openalex_id: `subfields/${subfield}` },
      ],
    };
  }
  return { heldBack: 'another field' };
}

function byRef(entries: readonly Entry[], source: string, scheme: string): Map<string, Entry> {
  return new Map(
    entries.flatMap((entry) => {
      const ref = entry.sourceId === source && !entry.gone ? sameRef(entry, scheme) : null;
      return ref === null ? [] : [[ref, entry] as const];
    }),
  );
}

/** Whether anybody looked at the finding again with a result either way. */
function isChecked(entry: Entry): boolean {
  return entry.facts.assertions.some(
    ({ dimension, value }) =>
      ['replicated', 'reproduced'].includes(dimension) && isDimensionValue(dimension, value),
  );
}

/** Medicine has no page about these, in the title or in the words that say what was found. */
function isAboutTaking(place: readonly Row<'fields'>[], entries: readonly Entry[]): boolean {
  return (
    place.some((field) => isMedicalSubject(field.openalex_id)) &&
    entries.some(({ record, facts }) =>
      [record.title, ...facts.statements.map((statement) => statement.body)].some((text) =>
        asksWhatToTake(text ?? ''),
      ),
    )
  );
}

/**
 * Gives every repeated paper of an open field a page with one statement. The DOI
 * of the paper is its identity, so nothing is matched by its words. It goes over
 * the rows that `resolveProblems` made, and leaves those as they are.
 */
export function resolveFindings(
  data: FindingTables,
  entries: readonly Entry[],
  ledgers: Ledgers,
  now: string,
): FindingTables & { readonly report: FindingsReport } {
  const problems = new Map(data.problems.map((row) => [row.id, row]));
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const aliases = new Map(data.aliases.map((row) => [rowKey('aliases', row), row]));
  const fields = new Map(data.fields.map((row) => [row.id, row]));
  const fieldsOf = new Map(data.problem_fields.map((row) => [rowKey('problem_fields', row), row]));
  const versionsOf = new Map<string, Row<'statement_versions'>[]>();
  for (const row of data.statement_versions) {
    const versions = versionsOf.get(row.statement_id);
    if (versions) versions.push(row);
    else versionsOf.set(row.statement_id, [row]);
  }

  const descriptions = byRef(entries, DESCRIPTIONS, 'doi');
  const subjects = byRef(entries, SUBJECTS, 'openalex');
  const heldBack: Record<string, number> = {};
  const live = new Set<string>();
  /** The new home of a problem, which replaces the one it had. */
  const placed = new Map<string, string>();

  const papers = entries
    .filter((entry) => entry.sourceId === FINDINGS_ANCHOR && !entry.gone)
    .sort((a, b) => compareText(a.id, b.id));
  for (const entry of papers) {
    const work = subjects.get(sameRef(entry, 'openalex') ?? '');
    const place = placeOf(subjectsSchema.parse(work?.record.fields.subjects ?? []));
    const doi = sameRef(entry, 'doi');
    const described = descriptions.get(doi ?? '') ?? entry;
    const reason =
      'heldBack' in place
        ? place.heldBack
        : !isChecked(entry)
          ? 'no result'
          : isAboutTaking(place.rows, [entry, described])
            ? 'doses, or what to take'
            : null;
    if ('heldBack' in place || reason !== null) {
      heldBack[reason ?? ''] = (heldBack[reason ?? ''] ?? 0) + 1;
      continue;
    }
    const key = findingKey(entry);
    const problem_id = ledgers.problem.issue(key, now);
    const statement_id = ledgers.statement.issue(key, now);
    const label = entry.facts.actors[0]?.name ?? '';
    const title = entry.record.title || label;
    live.add(problem_id);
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
      label: 'The finding',
      sort: 0,
      lifecycle: 'active',
      successor_id: null,
    });
    const names = [
      { alias: label, kind: 'name' },
      ...(doi === null ? [] : [{ alias: doi, kind: 'external_id' } as const]),
    ] as const;
    for (const { alias, kind } of names) {
      const row = { problem_id, alias, norm: normalizeAlias(alias), kind };
      if (row.norm !== '') aliases.set(rowKey('aliases', row), row);
    }
    for (const row of place.rows) fields.set(row.id, row);
    placed.set(problem_id, place.rows.at(-1)?.id ?? '');

    const versions = versionsOf.get(statement_id) ?? [];
    versionsOf.set(statement_id, withWording(described, statement_id, versions));
  }

  // A paper that left the list, or that turned out to belong elsewhere, keeps its number.
  for (const { id, issued_for } of ledgers.problem.entries) {
    const row = problems.get(id);
    if (!issued_for.startsWith('finding:') || live.has(id) || row?.lifecycle !== 'active') continue;
    problems.set(id, { ...row, lifecycle: 'removed' });
    for (const each of statements.values()) {
      if (each.problem_id === id) statements.set(each.id, { ...each, lifecycle: 'removed' });
    }
  }
  const keptPlaces = [...fieldsOf.values()].filter((row) => !placed.has(row.problem_id));
  return {
    problems: [...problems.values()],
    statements: [...statements.values()],
    statement_versions: [...versionsOf.values()].flat(),
    aliases: [...aliases.values()],
    fields: [...fields.values()],
    problem_fields: [
      ...keptPlaces,
      ...[...placed].map(([problem_id, field_id]) => ({ problem_id, field_id })),
    ],
    report: { listed: live.size, heldBack },
  };
}

/**
 * The wordings of a statement, with the one it has now as the newest. A source can go back
 * to an earlier text. That gets a new number, and the row it had goes, since each text has one.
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
  if (!input || newest?.norm_hash === norm_hash) return byAge;
  const version: Row<'statement_versions'> = {
    id: `${statement_id}.v${newest ? versionNumber(newest) + 1 : 1}`,
    statement_id,
    kind: input.kind,
    language: input.language,
    body: input.body,
    norm_hash,
    lean_name: null,
    context_json: { ...input.context_json, url: entry.record.url },
    translates_id: null,
    source_record_version_id: entry.version.id,
    license_spdx: input.license_spdx,
    created_at: entry.version.observed_at,
  };
  return [...byAge.filter((row) => row.norm_hash !== norm_hash), version];
}
