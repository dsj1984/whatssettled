import type { Adapter } from '@whatssettled/adapter-kit';
import { currentPositions, type Dataset, type Row, type TableName } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { type Match, matchEntry, PositionHistory, prizesOf } from './attach.ts';
import type { Curation } from './curation.ts';
import { type Entry, isPublished, readEntries } from './entries.ts';
import { type FindingsReport, resolveFindings } from './findings.ts';
import { FORMAL_ANCHOR, NUMBER_ANCHOR } from './groups.ts';
import { resolveProblems } from './problems.ts';
import { propose, updateQueue } from './queue.ts';

export interface ResolveOptions {
  readonly store: RecordStore;
  readonly adapters: readonly Adapter[];
  readonly curation: Curation;
  readonly now?: () => Date;
}

export interface ResolveReport {
  readonly problems: number;
  readonly statements: number;
  readonly findings: FindingsReport;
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

  // Findings are known by the DOI of their paper, so only the rest needs matching.
  const isFormal = ({ manifest }: Adapter) => manifest.tiers.includes('formal');
  const entries = readEntries(data, adapters.filter(isFormal));
  const papers = readEntries(
    data,
    adapters.filter((adapter) => !isFormal(adapter) && isPublished(adapter)),
  );
  const resolved = resolveProblems(data, entries, ledgers, curation.featured, now);
  const { report: findings, ...listed } = resolveFindings(resolved, papers, ledgers, now);
  const answers = new Map(curation.answers.map((answer) => [answer.record, answer]));
  const known = new Set(resolved.statements.map((row) => row.id));
  for (const { record, statement } of curation.answers) {
    if (!known.has(statement)) throw new Error(`The answer for ${record} names ${statement}`);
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
  for (const entry of inOrderOfLineage(entries)) {
    if (entry.gone) continue;
    const match = matchEntry(entry, resolved, answers);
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
  await write('fields', listed.fields);
  await write('problems', listed.problems);
  await write('problem_fields', listed.problem_fields);
  await write('aliases', listed.aliases);
  await write('statements', listed.statements);
  await write('statement_versions', listed.statement_versions);
  await write('positions', positions);
  const ours = new Set(entries.flatMap((entry) => prizesOf(entry, NOWHERE).map((row) => row.id)));
  await write('prizes', [...data.prizes.filter((row) => !ours.has(row.id)), ...prizes]);
  await write('match_decisions', decisions);

  return {
    problems: listed.problems.filter((row) => row.lifecycle === 'active').length,
    statements: listed.statements.filter((row) => row.lifecycle === 'active').length,
    findings,
    matched,
    unmatched,
    queued,
    waiting: proposals.filter((each) => !open.has(`${each.entry.id} ${each.statementId}`)).length,
    discarded,
  };
}

/** For asking which prize IDs an entry owns, wherever it is attached. */
const NOWHERE: Match = { statementId: 'S1', rule: 'A1' };
