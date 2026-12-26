import type { Adapter } from '@whatssettled/adapter-kit';
import { currentPositions, type Dataset, type Row, type TableName } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { type Match, matchEntry, PositionHistory, prizesOf } from './attach.ts';
import type { Curation } from './curation.ts';
import { type Entry, isPublished, readEntries } from './entries.ts';
import { type FindingsReport, pagesOfFindings } from './findings.ts';
import { FORMAL_ANCHOR, NUMBER_ANCHOR } from './groups.ts';
import { type ListedReport, pagesOfLists } from './listed.ts';
import { usedFields, writePages } from './pages.ts';
import { resolveProblems } from './problems.ts';
import { propose, updateQueue } from './queue.ts';
import type { IsOpen } from './subjects.ts';

export interface ResolveOptions {
  readonly store: RecordStore;
  readonly adapters: readonly Adapter[];
  readonly curation: Curation;
  readonly now?: () => Date;
  /** Which fields may have pages. A preview opens all of them. */
  readonly isOpen?: IsOpen;
}

export interface ResolveReport {
  readonly problems: number;
  readonly statements: number;
  readonly findings: FindingsReport;
  readonly listed: ListedReport;
  /** Entries attached by each rule, by source. */
  readonly matched: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** Entries with no problem of ours, by source. */
  readonly unmatched: Readonly<Record<string, number>>;
  readonly queued: number;
  /** Good enough to ask about, and over the size of the queue. */
  readonly waiting: number;
  readonly discarded: number;
}

/** Upstream sources first, because a copy is compared with what it was copied from. */
function inOrderOfLineage(entries: readonly Entry[]): Entry[] {
  const rank = ({ sourceId }: Entry) => ([FORMAL_ANCHOR, NUMBER_ANCHOR].includes(sourceId) ? 0 : 1);
  return entries.toSorted((a, b) => rank(a) - rank(b));
}

/**
 * Decides which entries of different sources are about the same statement, and
 * writes down what each source says about it. It works from saved records alone,
 * so it can be repeated at any time, and a second run changes nothing. SPEC 3.6.
 */
export async function resolve(options: ResolveOptions): Promise<ResolveReport> {
  const { store, adapters, curation } = options;
  const now = (options.now?.() ?? new Date()).toISOString();
  const data: Dataset = await store.readAll();
  const ledgers = {
    problem: await store.readLedger('problem'),
    statement: await store.readLedger('statement'),
  };

  // Only mathematics needs matching. The others name what they are about by an identifier.
  const isFormal = ({ manifest }: Adapter) => manifest.tiers.includes('formal');
  const entries = readEntries(data, adapters.filter(isFormal));
  const others = readEntries(
    data,
    adapters.filter((adapter) => !isFormal(adapter) && isPublished(adapter)),
  );
  const resolved = resolveProblems(data, entries, ledgers, curation.featured, now);
  const answers = new Map(curation.answers.map((answer) => [answer.record, answer]));
  const known = new Set(resolved.statements.map((row) => row.id));
  for (const { record, statement } of curation.answers) {
    if (!known.has(statement)) throw new Error(`The answer for ${record} names ${statement}`);
  }

  const matchOf = new Map(
    entries.flatMap((entry) => {
      const match = entry.gone ? null : matchEntry(entry, resolved, answers);
      return match ? [[entry, match] as const] : [];
    }),
  );
  // A question we list already gets no second page.
  const shown = new Set(adapters.filter(isPublished).map((adapter) => adapter.manifest.id));
  const asking = [...entries, ...others].filter(
    (entry) => shown.has(entry.sourceId) && !matchOf.has(entry),
  );
  const findings = pagesOfFindings(others, options.isOpen);
  const lists = pagesOfLists(asking, resolved, ledgers.problem, options.isOpen);
  const listed = writePages(resolved, [...findings.pages, ...lists.pages], ledgers, now);
  for (const [key, members] of lists.members) {
    const statementId = ledgers.statement.find(key);
    if (statementId === null) throw new Error(`${key} has no statement`);
    for (const entry of members) matchOf.set(entry, { statementId, rule: 'A9' });
  }

  const history = new PositionHistory(data, now);
  const attached = new Map<string, Entry[]>();
  const unattached: Entry[] = [];
  const prizes: Row<'prizes'>[] = [];
  const matched: Record<string, Record<string, number>> = {};
  const unmatched: Record<string, number> = {};
  const attach = (entry: Entry, match: Match) => {
    history.record(entry, match);
    prizes.push(...prizesOf(entry, match));
    attached.set(match.statementId, [...(attached.get(match.statementId) ?? []), entry]);
    const counts = matched[entry.sourceId] ?? {};
    matched[entry.sourceId] = { ...counts, [match.rule]: (counts[match.rule] ?? 0) + 1 };
  };
  const listing = others.filter((entry) => entry.facts.page !== null);
  for (const entry of inOrderOfLineage([...entries, ...listing])) {
    if (entry.gone) continue;
    const match = matchOf.get(entry);
    if (match) attach(entry, match);
    else {
      history.forget(entry.id);
      unattached.push(entry);
      unmatched[entry.sourceId] = (unmatched[entry.sourceId] ?? 0) + 1;
    }
  }

  const positions = history.rows;
  const { proposals, discarded } = propose(
    unattached,
    resolved,
    attached,
    currentPositions({ ...data, positions }),
  );
  const decisions = updateQueue(data.match_decisions, proposals, curation.answers, now);
  const queued = decisions.filter((row) => row.state === 'queued').length;
  const open = new Set(decisions.map((row) => `${row.left_ref} ${row.right_ref}`));

  // The ledgers go first. An ID that was given out and never used does no harm, and
  // one that was used and never recorded would be given out twice.
  await store.writeLedger(ledgers.problem);
  await store.writeLedger(ledgers.statement);
  const write = async <T extends TableName>(table: T, rows: Iterable<Row<T>>) => {
    await store.write(table, rows);
  };
  await write('fields', usedFields(listed));
  await write('problems', listed.problems);
  await write('problem_fields', listed.problem_fields);
  await write('aliases', listed.aliases);
  await write('statements', listed.statements);
  await write('statement_versions', listed.statement_versions);
  await write('positions', positions);
  await write('actors', withSpeakers(data.actors, [...matchOf.keys()]));
  const ours = new Set(
    [...entries, ...listing].flatMap((entry) => prizesOf(entry, NOWHERE).map((row) => row.id)),
  );
  await write('prizes', [...data.prizes.filter((row) => !ours.has(row.id)), ...prizes]);
  await write('match_decisions', decisions);

  return {
    problems: listed.problems.filter((row) => row.lifecycle === 'active').length,
    statements: listed.statements.filter((row) => row.lifecycle === 'active').length,
    findings: findings.report,
    listed: lists.report,
    matched,
    unmatched,
    queued,
    waiting: proposals.filter((each) => !open.has(`${each.entry.id} ${each.statementId}`)).length,
    discarded,
  };
}

/** For asking which prize IDs an entry owns, wherever it is attached. */
const NOWHERE: Match = { statementId: 'S1', rule: 'A1' };

/** Those whose verdicts a list passes on. What is on record about somebody stays. */
function withSpeakers(known: readonly Row<'actors'>[], entries: readonly Entry[]): Row<'actors'>[] {
  const actors = new Map(known.map((row) => [row.id, row]));
  for (const { facts } of entries) {
    const speakers = new Set(facts.positions.map((position) => position.said_by));
    for (const actor of facts.actors) {
      if (speakers.has(actor.id) && !actors.has(actor.id)) actors.set(actor.id, actor);
    }
  }
  return [...actors.values()];
}
