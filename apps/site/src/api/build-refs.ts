import type { Row } from '@whatssettled/core';
import type { Entry } from '@whatssettled/pipeline';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { survivorOf } from '../lib/problem-paths.ts';
import { canonicalRef, refKey } from './refs.ts';
import type { Target, UnmatchedEntry } from './stored.ts';

/** A page that this many entries link to is a list, and names none of them. */
const MAX_ENTRIES_PER_URL = 20;

/** What an adapter reads from a source record, or null when none can read it. */
export type EntryOf = (record: Row<'source_records'>) => Entry | null;

type Place = Pick<Target, 'problem' | 'statement' | 'claim' | 'rule'>;

class Refs {
  readonly byKey = new Map<string, Target[]>();

  /** `text` is an identifier, which has to match in full. */
  add(text: string, target: Omit<Target, 'text'>): void {
    const canonical = canonicalRef(text);
    this.#put(refKey(canonical), { text: canonical, ...target });
  }

  /** A name matches whatever its case, accents and punctuation. */
  addName(name: string, target: Omit<Target, 'text'>): void {
    this.#put(refKey(name), { text: null, ...target });
  }

  /** Most identifiers have one target, so a list costs far less memory than a set. */
  #put(key: string, target: Target): void {
    const targets = this.byKey.get(key);
    if (!targets) {
      this.byKey.set(key, [target]);
      return;
    }
    const text = JSON.stringify(target);
    if (!targets.some((known) => JSON.stringify(known) === text)) targets.push(target);
  }
}

/** Follows merges. Null when the statement was removed. */
function currentStatement(index: SiteIndex, id: string): Place | null {
  const seen = new Set<string>();
  let row = must(index.statements, id);
  while (row.lifecycle === 'merged') {
    if (seen.has(row.id)) throw new Error(`${id} was merged into itself`);
    seen.add(row.id);
    row = must(index.statements, row.successor_id ?? '');
  }
  if (row.lifecycle === 'removed') return null;
  const problem = survivorOf(must(index.problems, row.problem_id), index.problems);
  return problem.lifecycle === 'active'
    ? { problem: problem.id, statement: row.id, rule: 'id' }
    : null;
}

/** Which statements each source entry is about, by its position or by its claims. */
function placesOfRecords(index: SiteIndex): Map<string, Place[]> {
  const recordOf = (versionId: string | null) =>
    index.recordVersions.get(versionId ?? '')?.source_record_id;
  const places = new Map<string, Map<string, Place>>();
  const put = (record: string | undefined | null, statementId: string, rule: string) => {
    const place = record ? currentStatement(index, statementId) : null;
    if (!record || !place) return;
    const known = places.get(record) ?? new Map<string, Place>();
    // An entry's position is noted first, and says the most about how it was matched.
    if (!known.has(place.statement ?? '')) known.set(place.statement ?? '', { ...place, rule });
    places.set(record, known);
  };
  // An entry can move to another statement, so its newest position decides.
  const newest = new Map(
    index.data.positions
      .toSorted((a, b) => a.observed_at.localeCompare(b.observed_at))
      .map((row) => [recordOf(row.source_record_version_id), row]),
  );
  for (const [record, row] of newest) put(record, row.statement_id, row.match_rule);
  for (const row of index.data.statement_versions) {
    const record = recordOf(row.source_record_version_id);
    if (record && !places.has(record)) put(record, row.statement_id, 'lean_name');
  }
  const putClaim = (record: string | undefined | null, claimId: string) => {
    for (const link of index.statementsByClaim.get(claimId) ?? []) {
      put(record, link.statement_id, link.match_rule);
    }
  };
  for (const claim of index.data.claims) putClaim(claim.source_record_id, claim.id);
  // A check of somebody else's claim is an entry of its own.
  for (const row of index.data.assertions) {
    if (row.claim_id) putClaim(recordOf(row.source_record_version_id), row.claim_id);
  }
  return new Map([...places].map(([record, known]) => [record, [...known.values()]]));
}

function unmatchedEntry({ record, facts, sourceId, version }: Entry): UnmatchedEntry {
  const [position] = facts.positions;
  return {
    title: record.title ?? record.native_id,
    url: record.url,
    position: position
      ? {
          source: sourceId,
          said_by: facts.actors.find(({ id }) => id === position.said_by)?.name ?? null,
          value: position.value,
          original_word: position.original_word,
          independent: record.derived_from === null,
          derived_from: record.derived_from?.split(':')[0] ?? null,
          derived_version: record.derived_version,
          match_rule: null,
          source_url: position.source_url,
          asserted_at: position.asserted_at,
          observed_at: version.observed_at,
        }
      : null,
  };
}

function addOwnIds(index: SiteIndex, refs: Refs): void {
  for (const problem of index.data.problems) {
    const survivor = survivorOf(problem, index.problems);
    if (survivor.lifecycle !== 'active') {
      refs.add(problem.id, { rule: 'id', removed: true });
      continue;
    }
    const moved = survivor === problem ? {} : { redirected_from: problem.id };
    refs.add(problem.id, { rule: 'id', problem: survivor.id, ...moved });
    refs.addName(problem.title, { rule: 'title', problem: survivor.id });
  }
  for (const { id } of index.data.statements) {
    const place = currentStatement(index, id);
    const moved = place && place.statement !== id ? { redirected_from: id } : {};
    refs.add(id, place ? { ...place, ...moved } : { rule: 'id', removed: true });
  }
  for (const { id } of index.data.claims) {
    const places = (index.statementsByClaim.get(id) ?? []).flatMap(
      (link) => currentStatement(index, link.statement_id) ?? [],
    );
    for (const place of places) refs.add(id, { ...place, claim: id });
    if (places.length === 0) refs.add(id, { rule: 'id', removed: true });
  }
}

function addNames(index: SiteIndex, refs: Refs): void {
  const exact = new Set<string>();
  for (const { lean_name, statement_id } of index.data.statement_versions) {
    const place = lean_name ? currentStatement(index, statement_id) : null;
    if (!lean_name || !place) continue;
    exact.add(lean_name);
    refs.add(lean_name, { ...place, rule: 'lean_name' });
  }
  for (const { alias, kind, problem_id } of index.data.aliases) {
    const problem = survivorOf(must(index.problems, problem_id), index.problems);
    if (problem.lifecycle !== 'active') continue;
    if (kind === 'lean_name') {
      if (!exact.has(alias)) refs.add(alias, { rule: 'lean_name', problem: problem.id });
      continue;
    }
    // A number or the title stands for the whole. Another name can mean one variant.
    const rule = kind === 'name' || kind === 'abbreviation' ? 'name' : 'number';
    refs.addName(alias, { rule, problem: problem.id });
  }
}

function addRecords(index: SiteIndex, entryOf: EntryOf, refs: Refs): void {
  const places = placesOfRecords(index);
  const byUrl = new Map<string, Omit<Target, 'text'>[]>();
  for (const row of index.data.source_records) {
    if (must(index.sources, row.source_id).state === 'hidden') continue;
    const entry = entryOf(row);
    let targets: Omit<Target, 'text'>[] = (places.get(row.id) ?? []).map((place) => ({
      ...place,
      record: row.id,
    }));
    if (targets.length === 0) {
      if (!entry || entry.gone) continue;
      targets = [{ rule: 'none', record: row.id, entry: unmatchedEntry(entry) }];
    }
    for (const target of targets) refs.add(row.id, target);
    const url = canonicalRef(row.url);
    byUrl.set(url, [...(byUrl.get(url) ?? []), ...targets]);
    for (const ref of entry?.facts.refs ?? []) {
      if (ref.scheme !== 'oeis') continue;
      for (const target of targets) {
        // The sequence is mentioned, which does not make it the question.
        refs.add(`oeis:${ref.value}`, target.problem ? { ...target, rule: 'cites' } : target);
      }
    }
  }
  for (const [url, targets] of byUrl) {
    if (targets.length > MAX_ENTRIES_PER_URL) continue;
    // One file or page can hold many entries, so its address names the page, not an entry.
    const shared = new Set(targets.map((target) => target.record)).size > 1;
    for (const { record, entry: _, ...target } of targets) {
      refs.add(url.replace(/^\/\//, 'https://'), {
        ...target,
        ...(shared && target.problem ? {} : { record }),
      });
    }
  }
}

/** What every identifier stands for, by its key. */
export function buildRefs(index: SiteIndex, entryOf: EntryOf): Map<string, Target[]> {
  const refs = new Refs();
  addOwnIds(index, refs);
  addNames(index, refs);
  addRecords(index, entryOf, refs);
  return refs.byKey;
}
