import type { ActorInput, Adapter } from '@whatssettled/adapter-kit';
import {
  type Assertion,
  assertionId,
  type Dataset,
  type IdLedger,
  type Row,
  rowKey,
  shortHash,
} from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { type Entry, entryReader, isPublished } from '../resolve/entries.ts';
import { FORMAL_ANCHOR } from '../resolve/groups.ts';
import { isOfScores, withComparedScores } from '../resolve/scores.ts';
import type { ClaimCuration } from './curation.ts';
import { type ClaimGroup, groupClaims, type Member } from './groups.ts';
import {
  findLinks,
  type Link,
  ListedPages,
  pageLinks,
  statementsByName,
  versionsFor,
} from './links.ts';
import { isOnlyNotice, noticesByDoi, withNotices } from './notices.ts';

export interface ClaimsOptions {
  readonly store: RecordStore;
  readonly adapters: readonly Adapter[];
  readonly curation: ClaimCuration;
  readonly now?: () => Date;
}

export interface ClaimsReport {
  /** Claims with a statement, and how many links each rule made. */
  readonly linked: number;
  readonly byRule: Readonly<Record<string, number>>;
  /** Claims about nothing we list, by the source that makes them. They get no ID. */
  readonly unlinked: Readonly<Record<string, number>>;
  /** Curated links that point at nothing. They need a person. */
  readonly unknown: readonly string[];
  readonly ambiguous: readonly string[];
}

function groupBy<R>(rows: readonly R[], key: (row: R) => string): Map<string, R[]> {
  const groups = new Map<string, R[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

const CHECKS: readonly string[] = ['machine_checked', 'replicated', 'human_reviewed'];
const PASSED: readonly string[] = ['passed', 'no_issue_found'];

type Tables = Pick<
  Dataset,
  'actors' | 'claims' | 'claim_actors' | 'claim_statements' | 'evidence' | 'reviews' | 'assertions'
>;

/** The rows as they will be written: everything on record, with this run's added. */
class Rows {
  readonly #tables = new Map<string, Map<string, unknown>>();

  constructor(data: Tables) {
    for (const table of TABLES) {
      const rows = data[table] as Row<typeof table>[];
      this.#tables.set(table, new Map(rows.map((row) => [rowKey(table, row), row])));
    }
  }

  #of<T extends keyof Tables>(table: T): Map<string, Row<T>> {
    return this.#tables.get(table) as Map<string, Row<T>>;
  }

  put<T extends keyof Tables>(table: T, row: Row<T>): void {
    this.#of(table).set(rowKey(table, row), row);
  }

  /** For history, where the first row stands. */
  keep<T extends keyof Tables>(table: T, row: Row<T>): void {
    const key = rowKey(table, row);
    if (!this.#of(table).has(key)) this.#of(table).set(key, row);
  }

  remove<T extends keyof Tables>(table: T, where: (row: Row<T>) => boolean): void {
    const rows = this.#of(table);
    for (const [key, row] of rows) if (where(row)) rows.delete(key);
  }

  all<T extends keyof Tables>(table: T): Row<T>[] {
    return [...this.#of(table).values()];
  }
}
const TABLES = [
  'actors',
  'claims',
  'claim_actors',
  'claim_statements',
  'evidence',
  'reviews',
  'assertions',
] as const satisfies (keyof Tables)[];

interface Ledgers {
  readonly claim: IdLedger;
  readonly evidence: IdLedger;
  readonly review: IdLedger;
}

/** Writes one claim and everything said about it. */
function writeClaim(
  group: ClaimGroup,
  rows: Rows,
  ledgers: Ledgers,
  now: string,
  isCorrected: (entry: Entry) => boolean,
): Assertion[] {
  const { root, members } = group;
  const claim_id = ledgers.claim.issue(group.ref, now);
  // What was written for this site reads better than a title made from a file.
  const curated = members.filter((member) => member.entry.curated);
  const notShown = [
    group.curated?.not_shown ?? null,
    ...[...curated, root].map((member) => member.claim.not_shown),
  ];
  rows.put('claims', {
    id: claim_id,
    kind: root.claim.kind,
    title: group.curated?.title ?? curated[0]?.claim.title ?? root.claim.title,
    claimed_at: root.claim.claimed_at,
    not_shown: notShown.find((text) => text !== null) ?? null,
    source_url: root.claim.source_url,
    source_record_id: root.entry.id,
    supersedes_id: null,
  });
  const { actor_role: role, actor_ids } = root.claim;
  rows.remove('claim_actors', (row) => row.claim_id === claim_id);
  for (const actor_id of actor_ids) rows.put('claim_actors', { claim_id, actor_id, role });

  // Outside mathematics a source reads what others did, and it corrects its mistakes. What it
  // said before is in the versions of its record. Without this, a mistake would stay.
  if (isCorrected(root.entry)) rows.remove('assertions', (row) => row.claim_id === claim_id);
  // Any other assertion is kept for ever, and so is the evidence it names.
  const named = new Set(rows.all('assertions').map((row) => row.evidence_id));
  rows.remove('evidence', (row) => row.claim_id === claim_id && !named.has(row.id));
  rows.remove('reviews', (row) => row.claim_id === claim_id);
  const evidenceByUrl = new Map<string, string>();
  return members.flatMap((member) => {
    const evidenceIds = writeEvidence(member, claim_id, evidenceByUrl, rows, ledgers, now);
    for (const { reviewer_id, scope, url, reviewed_at } of member.reviews) {
      const subject = `${member.ref} ${shortHash(JSON.stringify([reviewer_id, scope, url]))}`;
      const id = ledgers.review.issue(subject, now);
      rows.put('reviews', { id, claim_id, reviewer_id, scope, url, reviewed_at });
    }
    return member.assertions.map((said): Assertion => {
      const identity = {
        claim_id,
        statement_version_id: null,
        dimension: said.dimension,
        value: said.value,
        actor_id: said.actor_id,
        source_url: said.source_url,
        asserted_at: said.date_moves ? firstDate(rows, claim_id, said) : said.asserted_at,
      };
      const row: Assertion = {
        id: assertionId(identity),
        ...identity,
        method: said.method,
        method_detail: said.method_detail,
        evidence_id: evidenceIds.get(said.evidence_key ?? '') ?? null,
        review_id: null,
        source_record_version_id: member.entry.version.id,
        observed_at: member.entry.version.observed_at,
      };
      rows.keep('assertions', row);
      return row;
    });
  });
}

/** When a check was first reported, for a source whose date moves with every edit. */
function firstDate(rows: Rows, claim_id: string, said: Member['assertions'][number]) {
  const known = rows
    .all('assertions')
    .filter(
      (row) =>
        row.claim_id === claim_id &&
        row.dimension === said.dimension &&
        row.value === said.value &&
        row.actor_id === said.actor_id &&
        row.source_url === said.source_url &&
        row.method_detail === said.method_detail,
    )
    .flatMap((row) => row.asserted_at ?? []);
  return [...known, ...(said.asserted_at === null ? [] : [said.asserted_at])].sort()[0] ?? null;
}

/** Two sources often link to the same page. It counts once. */
function writeEvidence(
  member: Member,
  claim_id: string,
  byUrl: Map<string, string>,
  rows: Rows,
  ledgers: Ledgers,
  now: string,
): Map<string, string> {
  const ids = new Map<string, string>();
  for (const { key, claim_key: _, ...item } of member.evidence) {
    // One report can hold several repeats of a paper, and each has a line of its own.
    const same = member.entry.isPaper ? member.ref + key : `${item.stance} ${item.url}`;
    const id = byUrl.get(same) ?? ledgers.evidence.issue(`${member.ref} ${key}`, now);
    ids.set(key, id);
    if (byUrl.has(same)) continue;
    byUrl.set(same, id);
    rows.put('evidence', { id, claim_id, ...item });
  }
  return ids;
}

/** Everyone the claims name, as described by hand where that was done. */
function writeActors(
  groups: readonly ClaimGroup[],
  described: readonly Row<'actors'>[],
  rows: Rows,
): void {
  const byId = new Map(described.map((actor) => [actor.id, actor]));
  const write = (id: string, named: ActorInput | undefined) => {
    const actor = byId.get(id) ?? named;
    if (!actor) throw new Error(`Nobody describes the actor ${id}`);
    if (actor.operator_id !== null) write(actor.operator_id, undefined);
    rows.put('actors', actor);
  };
  for (const { members } of groups) {
    for (const { entry, claim, assertions, reviews } of members) {
      const named = new Map(entry.facts.actors.map((actor) => [actor.id, actor]));
      const ids = [
        ...claim.actor_ids,
        ...assertions.map((each) => each.actor_id),
        ...reviews.map((each) => each.reviewer_id),
      ];
      for (const id of new Set(ids)) write(id, named.get(id));
    }
  }
}

function lastCheck(assertions: readonly Assertion[]): string | null {
  const dates = assertions
    .filter((row) => CHECKS.includes(row.dimension) && PASSED.includes(row.value))
    .flatMap((row) => row.asserted_at ?? []);
  return dates.sort().at(-1) ?? null;
}

/**
 * Turns what the sources say about claims into rows, and attaches each claim to
 * the statements it is about. Run it after `resolve`, which gives out the
 * statements, and before `derive`. It changes no row that `resolve` writes. A
 * second run changes nothing. SPEC 4.3.
 */
export async function linkClaims(options: ClaimsOptions): Promise<ClaimsReport> {
  const { store, adapters, curation } = options;
  const now = (options.now?.() ?? new Date()).toISOString();
  const data = await store.readAll();
  const sources = adapters.filter(
    (adapter) => adapter.manifest.tiers.includes('formal') || isPublished(adapter),
  );
  // Most records of a registry of mathematics make no claim, and there are many of them.
  const read = entryReader(data, sources);
  const statementLedger = await store.readLedger('statement');
  const pages = new ListedPages(data, statementLedger);
  const says = (entry: Entry) => entry.facts.claims.length > 0 || entry.sourceId === FORMAL_ANCHOR;
  const relevant = data.source_records.flatMap((row) => {
    const entry = read(row);
    if (entry) pages.add(entry);
    return entry && (says(entry) || isOfScores(entry)) ? [entry] : [];
  });
  const entries = withComparedScores(relevant).filter(says);
  // A repeat or a notice that its source took back no longer counts. A proof stays on record.
  const corrected = new Set(
    sources
      .filter(({ manifest }) => !manifest.tiers.includes('formal'))
      .map((each) => each.manifest.id),
  );
  const standing = entries.filter((entry) => !(entry.gone && corrected.has(entry.sourceId)));
  const ledgers = {
    claim: await store.readLedger('claim'),
    evidence: await store.readLedger('evidence'),
    review: await store.readLedger('review'),
  };
  const notices = noticesByDoi(standing);
  const papers = new Set(
    standing
      .filter(({ facts }) => facts.claims.some(({ key }) => key === 'paper'))
      .map((entry) => entry.record.native_id),
  );
  const { groups: grouped, unknown } = groupClaims(
    // The rest of the notices are about papers that others give as evidence.
    standing.filter((entry) => !isOnlyNotice(entry) || papers.has(entry.record.native_id)),
    curation.links,
    (ref) => ledgers.claim.find(ref) !== null,
  );
  const groups = grouped.map((group) => ({
    ...group,
    members: group.members.map((member) => ({ ...member, ...withNotices(member, notices) })),
  }));
  const versionsOf = groupBy(data.statement_versions, (version) => version.statement_id);
  const found = findLinks(groups, entries, statementsByName(data), versionsOf);

  const active = new Set(
    data.statements.filter((row) => row.lifecycle === 'active').map((row) => row.id),
  );
  const linksOf = (group: ClaimGroup): readonly Link[] => [
    ...pageLinks(group, statementLedger, pages, active),
    ...(found.links.get(group) ?? []),
  ];
  // A claim that lost its link stays on record, because its ID was published.
  const listed = groups.filter(
    (group) => linksOf(group).length > 0 || ledgers.claim.find(group.ref) !== null,
  );

  const rows = new Rows(data);
  writeActors(listed, curation.actors, rows);
  const attached = groupBy(data.claim_statements, (row) => row.claim_id);
  const byRule: Record<string, number> = {};
  for (const group of listed) {
    const assertions = writeClaim(group, rows, ledgers, now, (entry) =>
      corrected.has(entry.sourceId),
    );
    const claim_id = ledgers.claim.issue(group.ref, now);
    const before = new Set(attached.get(claim_id)?.map((row) => row.statement_version_id));
    rows.remove('claim_statements', (row) => row.claim_id === claim_id);
    for (const { statementId, effect, rule, versionIds } of linksOf(group)) {
      byRule[rule] = (byRule[rule] ?? 0) + 1;
      const versions = versionsOf.get(statementId) ?? [];
      const about = versionIds
        ? versions.filter(({ id }) => versionIds.includes(id) || before.has(id))
        : versionsFor(versions, before, lastCheck(assertions));
      for (const { id } of about) {
        rows.put('claim_statements', {
          claim_id,
          statement_version_id: id,
          effect,
          match_rule: rule,
        });
      }
    }
  }

  // The ledgers go first, as in `resolve`.
  for (const ledger of Object.values(ledgers)) await store.writeLedger(ledger);
  for (const table of TABLES) await store.write(table, rows.all(table));

  const unlinked: Record<string, number> = {};
  for (const group of groups) {
    if (linksOf(group).length > 0) continue;
    const { sourceId } = group.root.entry;
    unlinked[sourceId] = (unlinked[sourceId] ?? 0) + 1;
  }
  return {
    linked: groups.filter((group) => linksOf(group).length > 0).length,
    byRule,
    unlinked,
    unknown: [...unknown, ...found.unknown],
    ambiguous: found.ambiguous,
  };
}
