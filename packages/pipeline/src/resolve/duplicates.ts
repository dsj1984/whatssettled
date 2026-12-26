import {
  compareText,
  type IdLedger,
  MINOR_SOURCES,
  normalizeAlias,
  verdictOf,
} from '@whatssettled/core';
import type { Entry } from './entries.ts';
import { add, isLikely } from './joins.ts';
import { titleSimilarity } from './queue.ts';
import { placesOfCode } from './subjects.ts';

// Two sources can list one question under keys of their own. Then it would have two pages, each
// with half of the evidence. This finds those before a page is made, without asking anybody.

/** The records of one page. The one that opens it comes first. */
type Group = readonly Entry[];

/** Words that change nothing when they are left out. "To" and "from" are not among them. */
const EMPTY_WORDS = new Set(['a', 'an', 'the']);
/** Names shorter than this, such as "Neutron", do not always mean the same. */
const TELLING_WORDS = 6;
/** Signs that `normalizeAlias` drops although a formula means something else without them. */
const SIGNS = /[+=<>≤≥≠^*/\\$±−×÷|~]|(?<![\p{L}\p{N}])-(?=\d)|#/gu;

/** Equal for titles that differ only in case, punctuation, articles and plurals. */
export function titleKey(title: string): string {
  const words = normalizeAlias(title)
    .split(' ')
    .filter((word) => !EMPTY_WORDS.has(word))
    .map((word) => (/^\p{L}{4,}s$/u.test(word) ? word.replace(/s$/, '') : word));
  return [words.join(' '), ...(title.match(SIGNS) ?? [])].join(' ');
}

const openerOf = (group: Group) => group.find((entry) => entry.facts.page?.opens);
const placesOf = (entry: Entry) => entry.facts.page?.subfields.flatMap(placesOfCode) ?? [];
const sourcesOf = (group: Group) => new Set(group.map((entry) => entry.sourceId));

/** Here, unlike in a comparison of sources, a list that only states a question counts as open. */
const verdictsOf = ({ facts }: Entry) =>
  facts.positions.map(({ value }) => (value === 'stated_open' ? 'open' : verdictOf(value)));

/** Whether the same title has to mean the same thing. */
function isSame(a: Group, b: Group): boolean {
  const [one, other] = [openerOf(a), openerOf(b)];
  if (!one || !other) return false;
  // A source that lists both knows them apart.
  const theirs = sourcesOf(b);
  if ([...sourcesOf(a)].some((source) => theirs.has(source))) return false;
  const [mine, yours] = [placesOf(one), placesOf(other)];
  if (mine[0]?.tier !== yours[0]?.tier) return false;
  // A file can have the name of another theorem than the one a list means, unless the library
  // says itself that it has that theorem.
  if (libraryOf(a) !== undefined) return false;
  const library = libraryOf(b);
  if (library !== undefined && !sourcesOf(a).has(library)) return false;
  if (!b.every((entry) => isLikely(one, entry))) return false;
  if (titleKey(one.facts.page?.title ?? '').split(' ').length >= TELLING_WORDS) return true;
  const sciences = new Set(mine.map(({ field }) => field));
  // "Fourier transforms of convolutions" can be a theorem, and the title of an open question.
  const verdicts = new Set([...a, ...b].flatMap(verdictsOf));
  return (
    yours.some(({ field }) => sciences.has(field)) &&
    !(verdicts.has('open') && verdicts.has('settled'))
  );
}

function papersOf(group: Group): string[] {
  const papers = group.flatMap(({ facts, record }) => [
    ...facts.refs.filter(({ scheme }) => scheme === 'doi').map(({ value }) => value),
    ...[record.url, ...facts.positions.map((position) => position.source_url)].flatMap(
      (url) => /^https?:\/\/(?:dx\.)?doi\.org\/(10\..+)$/.exec(url)?.[1] ?? [],
    ),
  ]);
  return [...new Set(papers.map((doi) => doi.toLowerCase()))];
}

/** Whether a source gives an answer. A list of open questions takes many from one paper. */
const hasAnswer = (group: Group) =>
  group.some(({ facts }) => facts.positions.some(({ value }) => value !== 'stated_open'));
/** Two wordings of one question from the same paper. Different ones were all below 0.5. */
const SIMILAR = 0.6;

/** Pages about a file of a library, which the library's own list of theorems can name too. */
const TOPICS_OF: Readonly<Record<string, string>> = { 'mathlib-topics': 'mathlib' };
const libraryOf = (group: Group) => TOPICS_OF[openerOf(group)?.sourceId ?? ''];

/** Whether the second page says what the first already says, from the same place. */
function isRepeat(first: Group, second: Group): boolean {
  if (libraryOf(second) !== undefined) return true;
  const papers = new Set(papersOf(first));
  return !hasAnswer(second) && papersOf(second).some((paper) => papers.has(paper));
}

export interface Distinct {
  /** Each question once. */
  readonly groups: readonly Group[];
  /** Records that only repeat a group. Their old address leads there, and they add nothing. */
  readonly repeats: ReadonlyMap<Group, Group>;
  /** Pages that joined another one, as `key of the page that stays` and `its own key`. */
  readonly joined: readonly (readonly [into: string, key: string])[];
  /** Groups that would be new, and rest on the paper that another source's page rests on. */
  readonly suspected: readonly Group[];
}

/**
 * Joins pages of different sources that ask the same in the same words, and keeps a new page
 * back when it is probably a second one. The page with the oldest number stays, because other
 * sites link to it, unless it is from a list of little known questions and the other is not. A
 * page that is already public is never taken down on a suspicion.
 */
export function withoutDuplicates(
  groups: readonly Group[],
  numberOf: (group: Group) => number | null,
): Distinct {
  const keyOf = (group: Group) => openerOf(group)?.facts.page?.key ?? '';
  // One without a verdict is only a title.
  const takesPart = (group: Group) => {
    const opener = openerOf(group);
    return opener !== undefined && group.some(({ facts }) => facts.positions.length > 0);
  };
  const age = new Map(groups.map((group) => [group, numberOf(group) ?? Number.MAX_SAFE_INTEGER]));
  const isMinor = (group: Group) => MINOR_SOURCES.has(openerOf(group)?.sourceId ?? '');
  // A question that few people know can give way to another problem, and must not take a
  // well-known one with it.
  const isTopic = (group: Group) => libraryOf(group) !== undefined;
  const byAge = (a: Group, b: Group) =>
    Number(isTopic(a)) - Number(isTopic(b)) ||
    Number(isMinor(a)) - Number(isMinor(b)) ||
    (age.get(a) ?? 0) - (age.get(b) ?? 0) ||
    compareText(keyOf(a), keyOf(b));

  const merged = new Map<Group, Group>();
  const repeats = new Map<Group, Group>();
  const gone = new Set<Group>();
  const joined: [string, string][] = [];
  const byTitle = new Map<string, Group[]>();
  for (const group of groups.filter(takesPart)) {
    add(byTitle, titleKey(openerOf(group)?.facts.page?.title ?? ''), group);
  }
  for (const same of byTitle.values()) {
    if (same.length < 2) continue;
    const [oldest, ...others] = same.toSorted(byAge);
    if (!oldest) continue;
    // One source with two things of this name: nobody can say which of them the other means.
    const sources = same.flatMap((group) => [...sourcesOf(group)]);
    if (new Set(sources).size < sources.length) continue;
    let all = oldest;
    let repeated: Group = [];
    for (const other of others) {
      if (!isSame(all, other)) continue;
      if (isRepeat(all, other)) repeated = [...repeated, ...other];
      else all = [...all, ...other];
      gone.add(other);
      joined.push([keyOf(oldest), keyOf(other)]);
    }
    if (all !== oldest) merged.set(oldest, all);
    if (repeated.length > 0) repeats.set(all, repeated);
  }

  const left = groups
    .filter((group) => !gone.has(group))
    .map((group) => merged.get(group) ?? group);
  const byPaper = new Map<string, Group[]>();
  for (const group of left.filter(takesPart)) {
    for (const paper of papersOf(group)) add(byPaper, paper, group);
  }
  const suspected = new Set<Group>();
  const isNew = (group: Group) => numberOf(group) === null;
  const isSuspect = (group: Group, other: Group) => {
    const theirs = sourcesOf(other);
    if (group === other || [...sourcesOf(group)].some((source) => theirs.has(source))) return false;
    if (hasAnswer(group) && hasAnswer(other)) return true;
    const [a, b] = [group, other].map((each) => titleKey(openerOf(each)?.facts.page?.title ?? ''));
    return titleSimilarity(a ?? '', b ?? '') >= SIMILAR;
  };
  for (const sharing of byPaper.values()) {
    if (sharing.length < 2) continue;
    for (const group of sharing.filter(isNew)) {
      // Of two new ones, the first stays.
      const before = sharing.filter((other) => !isNew(other) || byAge(other, group) < 0);
      if (before.some((other) => !suspected.has(other) && isSuspect(group, other))) {
        suspected.add(group);
      }
    }
  }
  return {
    groups: left.filter((group) => !suspected.has(group)),
    repeats,
    joined,
    suspected: [...suspected],
  };
}

/** The number of the page that a group already has. */
export function pageNumber(ledger: IdLedger, keysOf: (group: Group) => string[]) {
  return (group: Group): number | null => {
    const ids = keysOf(group).flatMap((key) => ledger.find(key) ?? []);
    return ids.length === 0 ? null : Math.min(...ids.map((id) => Number(id.slice(1))));
  };
}
