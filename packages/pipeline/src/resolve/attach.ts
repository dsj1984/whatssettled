import {
  compareText,
  type Dataset,
  type Position,
  positionId,
  type Row,
  slugify,
  verdictOf,
} from '@whatssettled/core';
import type { MatchAnswer } from './curation.ts';
import { type Entry, sameRef } from './entries.ts';
import { FORMAL_ANCHOR, NUMBER_ANCHOR } from './groups.ts';
import type { ResolvedProblems } from './problems.ts';

/** The rules of SPEC 3.6 that attach an entry without asking anyone. */
export type MatchRule = 'A1' | 'A2' | 'A4' | 'A9' | 'curated';

export interface Match {
  readonly statementId: string;
  readonly rule: MatchRule;
}

/** Finds the statement an entry is about, by identifiers alone. */
export function matchEntry(
  entry: Entry,
  resolved: Pick<ResolvedProblems, 'statementOf' | 'statementOfNumber'>,
  answers: ReadonlyMap<string, MatchAnswer>,
): Match | null {
  const { statementOf, statementOfNumber } = resolved;
  if (entry.sourceId === FORMAL_ANCHOR || entry.sourceId === NUMBER_ANCHOR) {
    const own = statementOf.get(entry.id);
    // The number says which problem it is, and not that the formal wording is faithful.
    const rule = entry.sourceId === NUMBER_ANCHOR ? 'A4' : 'A1';
    return own ? { statementId: own, rule } : null;
  }
  // A shared Lean name is only proof for a copy and for a reference a person wrote.
  const name = sameRef(entry, 'lean-decl');
  const formal = name === null ? undefined : `${FORMAL_ANCHOR}:${name}`;
  const named = statementOf.get(formal ?? '');
  if (named && entry.record.derived_from === formal) return { statementId: named, rule: 'A2' };
  if (named && entry.curated) return { statementId: named, rule: 'curated' };
  const number = sameRef(entry, 'erdos');
  const numbered = number === null ? undefined : statementOfNumber.get(number);
  if (numbered) return { statementId: numbered, rule: 'A4' };
  const answer = answers.get(entry.id);
  if (answer?.answer === 'same') return { statementId: answer.statement, rule: 'curated' };
  return null;
}

type VersionRow = Row<'source_record_versions'>;

/** Every position on record, and what each source record said last. */
export class PositionHistory {
  readonly #rows: Map<string, Position>;
  readonly #versions: ReadonlyMap<string, VersionRow>;
  /** Oldest first. */
  readonly #ofRecord = new Map<string, Position[]>();
  readonly #now: string;

  constructor(data: Pick<Dataset, 'positions' | 'source_record_versions'>, now: string) {
    this.#now = now;
    this.#rows = new Map(data.positions.map((row) => [row.id, row]));
    this.#versions = new Map(data.source_record_versions.map((row) => [row.id, row]));
    const byAge = [...data.positions].sort((a, b) => compareText(a.observed_at, b.observed_at));
    for (const row of byAge) {
      const record = this.#versions.get(row.source_record_version_id ?? '')?.source_record_id;
      if (record !== undefined) this.#remember(record, row);
    }
  }

  get rows(): Position[] {
    return [...this.#rows.values()];
  }

  #remember(record: string, row: Position): void {
    this.#ofRecord.set(record, [...(this.#ofRecord.get(record) ?? []), row]);
  }

  latest(record: string): Position | null {
    return this.#ofRecord.get(record)?.at(-1) ?? null;
  }

  /**
   * The upstream position this one repeats, or null when the entry speaks for
   * itself. A copy repeats what its upstream says or used to say. "Open" is where
   * every listing starts, so an open copy that differs is merely old. Any other
   * answer that the upstream never gave is the copying site's own.
   */
  #copiedFrom(entry: Entry, value: string): string | null {
    const upstream = this.#ofRecord.get(entry.record.derived_from ?? '');
    const verdict = verdictOf(value);
    if (!upstream || verdict === null || verdict === 'claimed') return null;
    const repeated = upstream.findLast((row) => verdictOf(row.value) === verdict);
    return (repeated ?? (verdict === 'open' ? upstream.at(-1) : undefined))?.id ?? null;
  }

  /**
   * Takes back what an entry was recorded as saying, once it turns out to be about
   * something else. That was our mistake, so it is no part of the source's history.
   */
  forget(record: string): void {
    for (const { id } of this.#ofRecord.get(record) ?? []) this.#rows.delete(id);
    this.#ofRecord.delete(record);
  }

  /** A better address for the same entry is no news, so its rows stay and point there. */
  #moveLinks(record: string, source_url: string): void {
    const rows = (this.#ofRecord.get(record) ?? []).map((row) => ({ ...row, source_url }));
    for (const row of rows) this.#rows.set(row.id, row);
    this.#ofRecord.set(record, rows);
  }

  /** Adds a row if the source says something new. Upstream entries must come first. */
  record(entry: Entry, match: Match): void {
    const [position] = entry.facts.positions;
    if (!position) return;
    const { value, original_word, asserted_at, source_url, said_by } = position;
    const known = this.latest(entry.id);
    // A later change upstream does not turn an own finding into a copy.
    const derived =
      known?.source_record_version_id === entry.version.id && known.value === value
        ? known.derived_from_position
        : this.#copiedFrom(entry, value);
    const versionOf = (row: Position) =>
      row.derived_from_position === null
        ? null
        : (this.#versions.get(row.source_record_version_id ?? '')?.derived_version ?? null);
    const derived_version = derived === null ? null : entry.record.derived_version;
    if (
      known !== null &&
      known.statement_id === match.statementId &&
      known.value === value &&
      known.original_word === original_word &&
      known.asserted_at === asserted_at &&
      known.said_by === said_by &&
      (known.derived_from_position === null) === (derived === null) &&
      versionOf(known) === derived_version
    ) {
      this.#moveLinks(entry.id, source_url);
      return;
    }

    const identity = {
      statement_id: match.statementId,
      source_id: entry.sourceId,
      value,
      asserted_at,
      derived_version,
    };
    let returns = 0;
    while (this.#rows.has(positionId({ ...identity, returns }))) returns += 1;
    const { observed_at } = entry.version;
    const row: Position = {
      id: positionId({ ...identity, returns }),
      statement_id: match.statementId,
      source_id: entry.sourceId,
      value,
      original_word,
      match_rule: match.rule,
      said_by,
      derived_from_position: derived,
      source_record_version_id: entry.version.id,
      source_url,
      asserted_at,
      // Our own reading can change while the source stands still. That happened now.
      observed_at:
        known === null || compareText(known.observed_at, observed_at) < 0 ? observed_at : this.#now,
    };
    this.#rows.set(row.id, row);
    this.#remember(entry.id, row);
  }
}

/** The prizes one entry lists, with IDs that stay the same from run to run. */
export function prizesOf(entry: Entry, match: Match): Row<'prizes'>[] {
  return entry.facts.prizes.map(({ name, amount, currency, source_url }, index) => ({
    id: slugify(`${entry.id}${index === 0 ? '' : ` ${index + 1}`}`),
    statement_id: match.statementId,
    name,
    amount,
    currency,
    body_id: null,
    source_url,
  }));
}
