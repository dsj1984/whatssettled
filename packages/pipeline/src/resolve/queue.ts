import {
  compareText,
  type Dataset,
  normalizeAlias,
  type Position,
  type Row,
  shortHash,
  verdictOf,
} from '@whatssettled/core';
import type { MatchAnswer } from './curation.ts';
import type { Entry } from './entries.ts';

/** SPEC 3.6. Only an entry with at least this score is worth a person's time. */
const MIN_SCORE = 0.5;
export const QUEUE_SIZE = 25;
const EXPIRES_AFTER_MS = 60 * 24 * 3_600_000;

const WEIGHTS = {
  same_title: 0.35,
  similar_title: 0.15,
  shared_reference: 0.25,
  shared_oeis: 0.15,
};
type Signal = keyof typeof WEIGHTS;

function trigrams(text: string): Set<string> {
  const padded = `  ${text} `;
  return new Set(Array.from({ length: padded.length - 2 }, (_, i) => padded.slice(i, i + 3)));
}

/** Shared trigrams over all trigrams, from 0 to 1. Expects normalized text. */
export function titleSimilarity(a: string, b: string): number {
  if (a === '' || b === '') return 0;
  const left = trigrams(a);
  const right = trigrams(b);
  const shared = [...left].filter((each) => right.has(each)).length;
  return shared / (left.size + right.size - shared);
}

interface Target {
  readonly statementId: string;
  readonly names: readonly string[];
  readonly references: ReadonlySet<string>;
  readonly featured: boolean;
}

function references(entries: readonly Entry[]): Set<string> {
  return new Set(
    entries.flatMap((entry) =>
      entry.facts.refs
        .filter((ref) => ['doi', 'arxiv', 'oeis'].includes(ref.scheme))
        .map((ref) => `${ref.scheme}:${ref.value}`),
    ),
  );
}

type ProblemRows = Pick<Dataset, 'problems' | 'statements' | 'aliases'>;

/** The problems an entry can be about. A problem with several main statements needs more than a title. */
function findTargets(rows: ProblemRows, attached: ReadonlyMap<string, readonly Entry[]>): Target[] {
  const statementsOf = new Map<string, Row<'statements'>[]>();
  for (const row of rows.statements) {
    if (row.lifecycle !== 'active') continue;
    statementsOf.set(row.problem_id, [...(statementsOf.get(row.problem_id) ?? []), row]);
  }
  const names = new Map<string, string[]>();
  for (const { problem_id, norm, kind } of rows.aliases) {
    if (kind === 'name') names.set(problem_id, [...(names.get(problem_id) ?? []), norm]);
  }
  return rows.problems.flatMap((problem) => {
    if (problem.lifecycle !== 'active') return [];
    const statements = statementsOf.get(problem.id) ?? [];
    const [main, second] = statements.filter((row) => row.role === 'main');
    if (!main || second) return [];
    return [
      {
        statementId: main.id,
        names: [normalizeAlias(problem.title), ...(names.get(problem.id) ?? [])],
        references: references(statements.flatMap((row) => attached.get(row.id) ?? [])),
        featured: problem.featured_rank !== null,
      },
    ];
  });
}

export interface Proposal {
  readonly entry: Entry;
  readonly statementId: string;
  readonly score: number;
  readonly signals: readonly Signal[];
  readonly impact: number;
}

function scoreOf(entry: Entry, title: string, target: Target): Pick<Proposal, 'score' | 'signals'> {
  const signals: Signal[] = [];
  if (target.names.includes(title)) signals.push('same_title');
  if (target.names.some((name) => titleSimilarity(title, name) >= 0.6)) {
    signals.push('similar_title');
  }
  const shared = [...references([entry])].filter((each) => target.references.has(each));
  if (shared.some((each) => !each.startsWith('oeis:'))) signals.push('shared_reference');
  if (shared.some((each) => each.startsWith('oeis:'))) signals.push('shared_oeis');
  const score = signals.reduce((sum, signal) => sum + WEIGHTS[signal], 0);
  return { signals, score: Math.min(1, Math.round(score * 100) / 100) };
}

/** What accepting would do for readers. */
function impactOf(entry: Entry, target: Target, current: readonly Position[], score: number) {
  const verdict = verdictOf(entry.facts.positions[0]?.value ?? '');
  const others = current
    .filter((position) => position.derived_from_position === null)
    .map((position) => verdictOf(position.value));
  const changesHeadline = verdict === 'settled' && !others.includes('settled');
  const showsDisagreement =
    (verdict === 'settled' && others.includes('open')) ||
    (verdict === 'open' && others.includes('settled'));
  return (
    (target.featured ? 100 : 0) +
    (changesHeadline ? 50 : 0) +
    (showsDisagreement ? 20 : 0) +
    10 * score
  );
}

/** Entries that no rule could attach, with the problem each one may be about. Best first. */
export function propose(
  unmatched: readonly Entry[],
  rows: ProblemRows,
  attached: ReadonlyMap<string, readonly Entry[]>,
  current: readonly Position[],
): { readonly proposals: Proposal[]; readonly discarded: number } {
  // Titles and papers are looked up, because comparing every pair would take hours.
  const byName = new Map<string, Target[]>();
  const byReference = new Map<string, Target[]>();
  const add = (index: Map<string, Target[]>, key: string, target: Target) => {
    index.set(key, [...(index.get(key) ?? []), target]);
  };
  for (const target of findTargets(rows, attached)) {
    for (const name of new Set(target.names)) add(byName, name, target);
    for (const reference of target.references) add(byReference, reference, target);
  }
  const positionsOf = new Map<string, Position[]>();
  for (const position of current) {
    positionsOf.set(position.statement_id, [
      ...(positionsOf.get(position.statement_id) ?? []),
      position,
    ]);
  }

  const proposals: Proposal[] = [];
  let discarded = 0;
  for (const entry of unmatched) {
    if (entry.gone || entry.facts.positions.length === 0) continue;
    const title = normalizeAlias(entry.record.title ?? '');
    const targets = new Set([
      ...(byName.get(title) ?? []),
      ...[...references([entry])].flatMap((each) => byReference.get(each) ?? []),
    ]);
    for (const target of targets) {
      const { score, signals } = scoreOf(entry, title, target);
      if (score < MIN_SCORE) {
        discarded += 1;
        continue;
      }
      const { statementId } = target;
      const impact = impactOf(entry, target, positionsOf.get(statementId) ?? [], score);
      proposals.push({ entry, statementId, score, signals, impact });
    }
  }
  proposals.sort(
    (a, b) =>
      b.impact - a.impact ||
      compareText(a.entry.id, b.entry.id) ||
      compareText(a.statementId, b.statementId),
  );
  return { proposals, discarded };
}

function decisionId(record: string, statement: string): string {
  return `m_${shortHash(JSON.stringify([record, statement]))}`;
}

/**
 * The rows of the review queue. Answers are final. An item nobody answered for 60
 * days is dropped, and comes back only when something new speaks for it.
 */
export function updateQueue(
  before: readonly Row<'match_decisions'>[],
  proposals: readonly Proposal[],
  answers: readonly MatchAnswer[],
  now: string,
): Row<'match_decisions'>[] {
  const known = new Map(before.map((row) => [row.id, row]));
  const result = new Map<string, Row<'match_decisions'>>();
  const proposed = new Map(
    proposals.map((each) => [decisionId(each.entry.id, each.statementId), each]),
  );

  for (const { record, statement, answer, on } of answers) {
    const id = decisionId(record, statement);
    const row = known.get(id);
    const proposal = proposed.get(id);
    result.set(id, {
      id,
      left_ref: record,
      right_ref: statement,
      score: proposal?.score ?? row?.score ?? 0,
      signals_json: row?.signals_json ?? { signals: [...(proposal?.signals ?? [])] },
      state: answer,
      decided_by: null,
      decided_at: `${on}T00:00:00Z`,
    });
  }

  let queued = 0;
  for (const [id, { entry, statementId, score, signals }] of proposed) {
    if (result.has(id)) continue;
    const row = known.get(id);
    const sameSignals = JSON.stringify(row?.signals_json.signals) === JSON.stringify(signals);
    if (row?.state === 'expired' && sameSignals) {
      result.set(id, row);
      continue;
    }
    if (queued === QUEUE_SIZE) continue;
    const since =
      row?.state === 'queued' && typeof row.signals_json.queued_at === 'string'
        ? row.signals_json.queued_at
        : now;
    const isExpired = Date.parse(now) - Date.parse(since) > EXPIRES_AFTER_MS;
    if (!isExpired) queued += 1;
    result.set(id, {
      id,
      left_ref: entry.id,
      right_ref: statementId,
      score,
      signals_json: { queued_at: since, signals: [...signals] },
      state: isExpired ? 'expired' : 'queued',
      decided_by: null,
      decided_at: isExpired ? now : null,
    });
  }
  // An expired item stays on record even when it no longer scores.
  for (const row of before) {
    if (row.state === 'expired' && !result.has(row.id)) result.set(row.id, row);
  }
  return [...result.values()];
}
