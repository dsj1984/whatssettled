import {
  type ClaimEffect,
  compareText,
  type Dataset,
  type IdLedger,
  type Row,
} from '@whatssettled/core';
import type { Entry } from '../resolve/entries.ts';
import { findingKey } from '../resolve/findings.ts';
import { FORMAL_ANCHOR } from '../resolve/groups.ts';
import { pageKey } from '../resolve/listed.ts';
import type { ClaimGroup } from './groups.ts';

/** One claim about one statement, and the rule that says so. SPEC 3.6. */
export interface Link {
  readonly statementId: string;
  readonly effect: ClaimEffect;
  readonly rule: 'A5' | 'A8' | 'A9' | 'curated';
}

export interface FoundLinks {
  readonly links: ReadonlyMap<ClaimGroup, readonly Link[]>;
  /** Curated links to a Lean name that no statement has or had. */
  readonly unknown: readonly string[];
  /** Proof links that fit more than one claim, so none was chosen. */
  readonly ambiguous: readonly string[];
}

/** The statement behind every Lean name, including names it had before. */
export function statementsByName(
  data: Pick<Dataset, 'statements' | 'statement_versions'>,
): Map<string, string> {
  const active = new Set(
    data.statements.filter((row) => row.lifecycle === 'active').map((row) => row.id),
  );
  const byAge = data.statement_versions.toSorted((a, b) => compareText(a.created_at, b.created_at));
  const names = new Map<string, string>();
  for (const { lean_name, statement_id } of byAge) {
    if (lean_name === null || !active.has(statement_id)) continue;
    names.set(lean_name.replace(/[«»]/g, ''), statement_id);
  }
  return names;
}

/**
 * The statements of pages that sources asked for: a tested paper (rule A8), the page of
 * the record that makes the claim, and any page a claim names by its key (rule A9).
 */
export function pageLinks(
  { members, about }: ClaimGroup,
  ledger: IdLedger,
  active: ReadonlySet<string>,
): Link[] {
  const links = new Map<string, Link>();
  const add = (key: string, effect: ClaimEffect, rule: Link['rule']) => {
    const statementId = ledger.find(key);
    if (statementId !== null && active.has(statementId)) {
      links.set(statementId, { statementId, effect, rule });
    }
  };
  for (const { entry } of members) {
    if (entry.isPaper) add(findingKey(entry), 'reports', 'A8');
    const { page, positions } = entry.facts;
    // A claim about a question of mathematics has to say what it does to it.
    const isFormal = positions.some((position) => position.tier === 'formal');
    if (page && !isFormal) add(pageKey(page.key), 'reports', 'A9');
  }
  for (const subject of about) {
    // Which words a tier allows is checked for all links when the database is built.
    if ('page' in subject) add(pageKey(subject.page), subject.effect as ClaimEffect, 'A9');
  }
  return [...links.values()];
}

/** A file on GitHub at any version, or null for a link to anything else. */
export function githubFile(link: string): string | null {
  const url = URL.parse(link);
  if (url?.hostname !== 'github.com') return null;
  const parts = /^\/([^/]+\/[^/]+)\/blob\/[^/]+\/(.+)$/.exec(url.pathname);
  return parts?.[1] && parts[2] ? `${parts[1]}/${parts[2]}`.toLowerCase() : null;
}

/** The statement a source names by its file and the end of its name, if there is just one. */
function statementsInFile(
  entries: readonly Entry[],
  statementOf: ReadonlyMap<string, string>,
): (file: string, name: string) => string | undefined {
  const byFile = new Map<string, string[]>();
  for (const { sourceId, gone, record } of entries) {
    const { file } = record.fields;
    if (sourceId !== FORMAL_ANCHOR || gone || typeof file !== 'string') continue;
    byFile.set(file, [...(byFile.get(file) ?? []), record.native_id]);
  }
  return (file, name) => {
    const found = byFile.get(file)?.filter((each) => each === name || each.endsWith(`.${name}`));
    return found?.length === 1 ? statementOf.get(found[0] ?? '') : undefined;
  };
}

function keysOfClaim(group: ClaimGroup): Set<string> {
  const keys = new Set<string>();
  const add = (link: unknown) => {
    const file = typeof link === 'string' ? githubFile(link) : null;
    if (file) keys.add(file);
  };
  for (const { claim, evidence } of group.members) {
    for (const item of evidence) {
      if (item.kind !== 'lean_proof' || item.stance !== 'supports') continue;
      // A folder or a whole repository holds more than one proof, so only files count.
      add(item.url);
      add(item.details_json.statement_url);
    }
    for (const ref of claim.identifiers) keys.add(ref);
  }
  return keys;
}

/** What a proof of the declaration says about the problem, in the registry's own reading. */
function effectOf(entry: Entry): ClaimEffect {
  const value = entry.facts.positions[0]?.value;
  return value === 'disproved' ? 'disproves' : value === 'independent' ? 'independent' : 'proves';
}

/**
 * Finds the statements each claim is about: first what a person or the source
 * itself wrote down, then the proof links in Formal Conjectures (rule A5).
 */
export function findLinks(
  groups: readonly ClaimGroup[],
  entries: readonly Entry[],
  statementOf: ReadonlyMap<string, string>,
): FoundLinks {
  const links = new Map<ClaimGroup, Map<string, Link>>(groups.map((group) => [group, new Map()]));
  const unknown: string[] = [];
  /** How curated links read a statement, for one that the registry negated or left unsaid. */
  const reading = new Map<string, ClaimEffect>();
  const inFile = statementsInFile(entries, statementOf);
  for (const group of groups) {
    for (const subject of group.about) {
      if ('page' in subject) continue;
      const { lean_name, file, effect } = subject;
      const statementId = file === null ? statementOf.get(lean_name) : inFile(file, lean_name);
      if (statementId === undefined) {
        unknown.push(`${group.ref} is about ${lean_name}`);
        continue;
      }
      links.get(group)?.set(statementId, { statementId, effect, rule: 'curated' });
      if (effect !== 'partial') reading.set(statementId, effect);
    }
  }

  const byKey = new Map<string, ClaimGroup[]>();
  for (const group of groups) {
    for (const key of keysOfClaim(group)) byKey.set(key, [...(byKey.get(key) ?? []), group]);
  }
  const ambiguous: string[] = [];
  for (const entry of entries) {
    if (entry.sourceId !== FORMAL_ANCHOR || entry.gone) continue;
    const statementId = statementOf.get(entry.record.native_id);
    if (statementId === undefined) continue;
    const effect = reading.get(statementId) ?? effectOf(entry);
    for (const ref of entry.facts.refs) {
      if (ref.relation !== 'formal_proof') continue;
      const key = ref.scheme === 'url' ? githubFile(ref.value) : `${ref.scheme}:${ref.value}`;
      const found = byKey.get(key ?? '') ?? [];
      // One result can be listed under two families, with the same key in both.
      const [group] = found;
      if (!group) continue;
      if (new Set(found.map((each) => each.key)).size > 1) {
        ambiguous.push(`${entry.id} links to ${ref.value}`);
        continue;
      }
      const known = links.get(group);
      if (known && !known.has(statementId)) {
        known.set(statementId, { statementId, effect, rule: 'A5' });
      }
    }
  }
  return {
    links: new Map([...links].map(([group, found]) => [group, [...found.values()]])),
    unknown,
    ambiguous,
  };
}

type VersionRow = Row<'statement_versions'>;

/**
 * The wordings a claim is attached to. It stays with the wording it was made about,
 * and joins a newer one only when somebody has checked it since. SPEC 3.5.
 */
export function versionsFor(
  versions: readonly VersionRow[],
  attached: ReadonlySet<string>,
  lastChecked: string | null,
): VersionRow[] {
  const formal = versions.filter((version) => version.kind === 'formal');
  const newest = (formal.length > 0 ? formal : versions)
    .toSorted((a, b) => Number(a.id.split('.v')[1]) - Number(b.id.split('.v')[1]))
    .at(-1);
  const kept = versions.filter((version) => attached.has(version.id));
  if (!newest || kept.includes(newest)) return kept;
  const isRechecked = lastChecked !== null && compareText(newest.created_at, lastChecked) < 0;
  return kept.length === 0 || isRechecked ? [...kept, newest] : kept;
}
