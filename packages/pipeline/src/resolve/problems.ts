import {
  compareText,
  type Dataset,
  type IdLedger,
  normalizeAlias,
  type Row,
  rowKey,
  slugify,
} from '@whatssettled/core';
import type { Featured } from './curation.ts';
import type { Entry } from './entries.ts';
import {
  fieldList,
  fieldText,
  type Group,
  groupEntries,
  isWholeProblem,
  roleIn,
  wordingHash,
} from './groups.ts';
import { cleanTitle, compareStatements, distinctLabels, labelOf } from './names.ts';
import { plainMath } from './plain-math.ts';
import { moreClasses, placesOfSubject, ROOT_FIELD, subjectOf, subjectOfTag } from './subjects.ts';

type ProblemTables = Pick<
  Dataset,
  | 'problems'
  | 'statements'
  | 'statement_versions'
  | 'aliases'
  | 'problem_fields'
  | 'fields'
  | 'positions'
  | 'source_record_versions'
>;

export interface Ledgers {
  readonly problem: IdLedger;
  readonly statement: IdLedger;
}

export interface ResolvedProblems
  extends Pick<
    Dataset,
    'problems' | 'statements' | 'statement_versions' | 'aliases' | 'problem_fields' | 'fields'
  > {
  /** Which statement each anchoring record is about. */
  readonly statementOf: ReadonlyMap<string, string>;
  /** The statement that stands for a whole numbered problem. */
  readonly statementOfNumber: ReadonlyMap<string, string>;
}

/** One formal statement of a problem, with the place it takes on the page. */
interface Item {
  readonly entry: Entry;
  readonly name: string;
  readonly role: Row<'statements'>['role'];
  readonly label: string;
}

/** In the order of the page. The curation file can name and order those of a featured problem. */
function itemsOf({ number, formal }: Group, choice: Featured | undefined): Item[] {
  const present = formal.filter((entry) => !entry.gone);
  const hasWhole = present.some((entry) => isWholeProblem(entry, number));
  const items = present
    .map((entry) => ({
      entry,
      name: entry.record.native_id,
      role: isWholeProblem(entry, number) ? 'main' : roleIn(entry, number, hasWhole),
    }))
    .sort(compareStatements);
  const onlyMain = items.filter(({ role }) => role === 'main').length === 1;
  const labels = distinctLabels(
    items.map(({ name, role }) => ({ name, label: labelOf(name, role, onlyMain) })),
  );
  const chosen = Object.keys(choice?.statements ?? {});
  const place = (name: string) => (chosen.includes(name) ? chosen.indexOf(name) : chosen.length);
  return items
    .map((item, index) => ({
      ...item,
      label: choice?.statements[item.name] ?? labels[index] ?? item.name,
    }))
    .sort((a, b) => place(a.name) - place(b.name));
}

/** The rows as they are rebuilt, one group at a time. */
class ProblemBuilder {
  readonly #problems: Map<string, Row<'problems'>>;
  readonly #statements: Map<string, Row<'statements'>>;
  readonly #versionsOf = new Map<string, Row<'statement_versions'>[]>();
  readonly #aliases: Map<string, Row<'aliases'>>;
  readonly #fields: Map<string, Row<'fields'>>;
  readonly #fieldsOf = new Map<string, Row<'problem_fields'>[]>();
  /** A1: where earlier runs put each record. */
  readonly #attached = new Map<string, string>();
  readonly #statementOf = new Map<string, string>();
  readonly #statementOfNumber = new Map<string, string>();
  readonly #live = new Set<string>();
  readonly #before: ProblemTables;
  readonly #ledgers: Ledgers;
  readonly #featured: readonly Featured[];
  readonly #now: string;

  constructor(data: ProblemTables, ledgers: Ledgers, featured: readonly Featured[], now: string) {
    this.#before = data;
    this.#ledgers = ledgers;
    this.#featured = featured;
    this.#now = now;
    this.#problems = new Map(data.problems.map((row) => [row.id, row]));
    this.#statements = new Map(data.statements.map((row) => [row.id, row]));
    this.#aliases = new Map(data.aliases.map((row) => [rowKey('aliases', row), row]));
    this.#fields = new Map(data.fields.map((row) => [row.id, row]));
    for (const row of data.statement_versions) push(this.#versionsOf, row.statement_id, row);
    for (const row of data.problem_fields) push(this.#fieldsOf, row.problem_id, row);

    const recordOf = new Map(
      data.source_record_versions.map((row) => [row.id, row.source_record_id]),
    );
    const byAge = data.positions.toSorted((a, b) => compareText(a.observed_at, b.observed_at));
    for (const position of byAge) {
      const record = recordOf.get(position.source_record_version_id ?? '');
      if (record !== undefined) this.#attached.set(record, position.statement_id);
    }
  }

  add(group: Group): void {
    const rank = this.#rankOf(group);
    const items = itemsOf(group, this.#featured[rank]);
    const statementIds = this.#knownStatements(group);
    const problemId = this.#problemIdOf(group, items, statementIds);
    if (problemId === null) return;
    this.#placeWhole(group, items, problemId);
    this.#placeItems(group, items, problemId, statementIds);
    this.#describe(group, items, problemId, rank);
  }

  /** Where the curation file lists this problem, or -1. */
  #rankOf({ number, formal }: Group): number {
    return this.#featured.findIndex(
      ({ problem }) =>
        (number !== null && problem === `erdos:${number}`) ||
        formal.some((entry) => !entry.gone && entry.record.native_id === problem),
    );
  }

  /** The IDs this group's formal entries had before, also under an older name. */
  #knownStatements({ formal }: Group): ReadonlyMap<string, string> {
    // A declaration that was renamed: one left this file and one with its exact text came.
    const left = new Map<string, string>();
    for (const entry of formal) {
      const id = this.#attached.get(entry.id);
      if (entry.gone && id !== undefined) left.set(wordingHash(entry), id);
    }
    const known = new Map<string, string>();
    for (const entry of formal) {
      if (entry.gone) continue;
      const id =
        this.#attached.get(entry.id) ??
        this.#ledgers.statement.find(entry.id) ??
        left.get(wordingHash(entry));
      if (id !== undefined) known.set(entry.id, id);
    }
    return known;
  }

  /** Null for a problem that was gone before we ever listed it. */
  #problemIdOf(
    { key, number, numbered }: Group,
    items: readonly Item[],
    statementIds: ReadonlyMap<string, string>,
  ): string | null {
    const issued = this.#ledgers.problem.find(key);
    if (issued !== null) return issued;
    // A file that moved keeps its problem, because its statements are still the same.
    const previous = items
      .map(({ entry }) => this.#statements.get(statementIds.get(entry.id) ?? '')?.problem_id)
      .find((id) => id !== undefined);
    if (number === null && previous !== undefined) return previous;
    const isLive = items.length > 0 || (numbered !== null && !numbered.gone);
    return isLive ? this.#ledgers.problem.issue(key, this.#now) : null;
  }

  /** The statement that stands for a numbered problem, which may have no formal wording yet. */
  #placeWhole({ number, numbered }: Group, items: readonly Item[], problemId: string): void {
    const hasWhole = items.some(({ entry }) => isWholeProblem(entry, number));
    if (number === null || !(hasWhole || (numbered && !numbered.gone))) return;
    const id = this.#ledgers.statement.issue(`erdos:${number}`, this.#now);
    this.#statementOfNumber.set(number, id);
    if (numbered) this.#statementOf.set(numbered.id, id);
    this.#live.add(id);
    if (hasWhole) return;
    this.#statements.set(id, {
      id,
      problem_id: problemId,
      role: 'main',
      label: 'The problem as a whole',
      sort: 0,
      lifecycle: 'active',
      successor_id: null,
    });
    if (numbered && !this.#versionsOf.has(id)) this.#addVersion(id, numbered);
  }

  #placeItems(
    { number }: Group,
    items: readonly Item[],
    problemId: string,
    statementIds: ReadonlyMap<string, string>,
  ): void {
    for (const [index, { entry, role, label }] of items.entries()) {
      const id = isWholeProblem(entry, number)
        ? this.#ledgers.statement.issue(`erdos:${number}`, this.#now)
        : (statementIds.get(entry.id) ?? this.#ledgers.statement.issue(entry.id, this.#now));
      this.#statementOf.set(entry.id, id);
      this.#live.add(id);
      this.#statements.set(id, {
        id,
        problem_id: problemId,
        role,
        label,
        sort: index + 1,
        lifecycle: 'active',
        successor_id: null,
      });
      this.#addVersion(id, entry);
    }
  }

  /**
   * Adds the wording if the statement has not had it before. What a source writes beside an
   * unchanged statement, to say it in words, is replaced in place.
   */
  #addVersion(statementId: string, entry: Entry): void {
    const [input] = entry.facts.statements;
    if (!input) return;
    const versions = this.#versionsOf.get(statementId) ?? [];
    const norm_hash = wordingHash(entry);
    const known = versions.findIndex(
      (version) => version.kind === input.kind && version.norm_hash === norm_hash,
    );
    const same = versions[known];
    if (same) {
      const context_json = { ...same.context_json };
      for (const beside of ['in_words', 'in_lean']) {
        const text = input.context_json[beside];
        if (text === undefined) delete context_json[beside];
        else context_json[beside] = text;
      }
      this.#versionsOf.set(statementId, versions.with(known, { ...same, context_json }));
      return;
    }
    push(this.#versionsOf, statementId, {
      id: `${statementId}.v${versions.length + 1}`,
      statement_id: statementId,
      kind: input.kind,
      language: input.language,
      body: input.body,
      norm_hash,
      lean_name: input.lean_name,
      context_json: { ...input.context_json, url: entry.record.url },
      translates_id: null,
      source_record_version_id: entry.version.id,
      license_spdx: input.license_spdx,
      created_at: entry.version.observed_at,
    });
  }

  /** The title, the names it can be found by, and the subjects. */
  #describe(group: Group, items: readonly Item[], problemId: string, rank: number): void {
    const { number, numbered, formal } = group;
    const source = items.length > 0 ? formal.find((entry) => !entry.gone) : (numbered ?? formal[0]);
    const original = plainMath(cleanTitle(source?.record.title ?? ''));
    const choice = this.#featured[rank];
    const title =
      choice?.title ??
      (number === null ? original || titleOfFile(source) : `Erdős Problem ${number}`);
    this.#problems.set(problemId, {
      id: problemId,
      slug: slugify(title),
      title,
      lifecycle: 'active',
      successor_id: null,
      featured_rank: choice ? rank + 1 : null,
      created_at: this.#problems.get(problemId)?.created_at ?? this.#now,
    });

    for (const { name } of items) this.#addAlias(problemId, name, 'lean_name');
    for (const name of choice?.aliases ?? []) {
      const isShort = /^[\p{Lu}\p{N}]+$/u.test(name);
      this.#addAlias(problemId, name, isShort ? 'abbreviation' : 'name');
    }
    if (number !== null) this.#addAlias(problemId, `Erdős ${number}`, 'external_id');
    if (original !== title) this.#addAlias(problemId, original, 'name');
    const remark = numbered ? fieldText(numbered, 'comments') : '';
    if (/\b(?:conjecture|problem|hypothesis|theorem)\b/i.test(remark)) {
      this.#addAlias(problemId, remark, 'name');
    }
    if (items.length > 0 || numbered) this.#setSubjects(problemId, title, items, numbered);
  }

  /** Old names stay, so a link or a search for one still works. */
  #addAlias(problem_id: string, alias: string, kind: Row<'aliases'>['kind']): void {
    const row = { problem_id, alias, norm: normalizeAlias(alias), kind };
    if (row.norm !== '') this.#aliases.set(rowKey('aliases', row), row);
  }

  /** The classes of the main statements, or the tags of the numbered list if there are none. */
  #setSubjects(
    problemId: string,
    title: string,
    items: readonly Item[],
    numbered: Entry | null,
  ): void {
    const mains = items.filter(({ role }) => role === 'main');
    const classes = (mains.length > 0 ? mains : items).flatMap(({ entry }) =>
      fieldList(entry, 'subjects').map(subjectOf),
    );
    const tags = numbered ? fieldList(numbered, 'tags').map(subjectOfTag) : [];
    const chosen = classes.some((subject) => subject !== null) ? classes : tags;
    const named = chosen.flatMap((subject) => (subject ? placesOfSubject(subject) : []));
    const places = [...named, ...moreClasses(named, title)];
    if (!this.#fields.has(ROOT_FIELD.id)) this.#fields.set(ROOT_FIELD.id, ROOT_FIELD);
    for (const row of places.flatMap(({ rows }) => rows)) this.#fields.set(row.id, row);
    const own = new Set(places.flatMap(({ rows }) => rows.at(-1)?.id ?? []));
    const ids = own.size > 0 ? [...own] : [ROOT_FIELD.id];
    this.#fieldsOf.set(
      problemId,
      ids.map((field_id) => ({ problem_id: problemId, field_id })),
    );
  }

  finish(): ResolvedProblems {
    this.#retireStatements();
    this.#retireProblems();
    return {
      problems: [...this.#problems.values()],
      statements: [...this.#statements.values()],
      statement_versions: [...this.#versionsOf.values()].flat(),
      aliases: [...this.#aliases.values()],
      problem_fields: [...this.#fieldsOf.values()].flat(),
      fields: [...this.#fields.values()],
      statementOf: this.#statementOf,
      statementOfNumber: this.#statementOfNumber,
    };
  }

  /** Closes what no source lists any more. IDs that came from elsewhere are left alone. */
  #retireStatements(): void {
    for (const { id, issued_for } of this.#ledgers.statement.entries) {
      const row = this.#statements.get(id);
      if (row?.lifecycle !== 'active' || this.#live.has(id)) continue;
      if (!/^(?:erdos|formal-conjectures):/.test(issued_for)) continue;
      this.#statements.set(id, { ...row, lifecycle: 'removed' });
    }
  }

  /** A problem whose statements all moved to another one points there. */
  #retireProblems(): void {
    const statementsOf = new Map<string, Row<'statements'>[]>();
    for (const row of this.#statements.values()) push(statementsOf, row.problem_id, row);
    const statementBefore = new Map(
      this.#before.statements.map((row) => [row.problem_id, row.id] as const),
    );
    for (const problem of this.#problems.values()) {
      const own = statementsOf.get(problem.id) ?? [];
      if (problem.lifecycle !== 'active' || own.some((row) => row.lifecycle === 'active')) continue;
      const moved = this.#statements.get(statementBefore.get(problem.id) ?? '')?.problem_id;
      if (own.length > 0) {
        this.#problems.set(problem.id, { ...problem, lifecycle: 'removed' });
      } else if (moved !== undefined && moved !== problem.id) {
        this.#problems.set(problem.id, { ...problem, lifecycle: 'merged', successor_id: moved });
      }
    }
  }
}

/**
 * Gives problems and statements their IDs and brings their rows up to date. IDs
 * come from the ledgers and from what earlier runs attached, so they survive a
 * renamed declaration, a moved file and a problem that gets its first formal
 * statement.
 */
export function resolveProblems(
  data: ProblemTables,
  entries: readonly Entry[],
  ledgers: Ledgers,
  featured: readonly Featured[],
  now: string,
): ResolvedProblems {
  const builder = new ProblemBuilder(data, ledgers, featured, now);
  for (const group of groupEntries(entries)) builder.add(group);
  return builder.finish();
}

function push<T>(lists: Map<string, T[]>, key: string, item: T): void {
  const list = lists.get(key);
  if (list) list.push(item);
  else lists.set(key, [item]);
}

function titleOfFile(entry: Entry | undefined): string {
  const name = (entry ? fieldText(entry, 'file') : '').split('/').at(-1)?.replace('.lean', '');
  return (name ?? '').replace(/(?<=[a-z])(?=[A-Z])/g, ' ') || 'Untitled problem';
}
