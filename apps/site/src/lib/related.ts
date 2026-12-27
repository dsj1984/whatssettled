import { type Problem, problemPath } from '@whatssettled/core';
import { type Connection, connectionsOf, NAMES_ONLY } from './connections.ts';
import { must, type SiteIndex } from './dataset.ts';
import { diseasesNamed } from './diseases.ts';
import { activeProblems, fieldGroups } from './lists.ts';
import { perIndex } from './per-index.ts';
import { explanationOf, questionOf } from './problem-page.ts';
import { headlineOf, leadStatements } from './status.ts';
import { statusOfRule } from './status-kinds.ts';
import { inlineToText, joinList } from './text.ts';

export interface RelatedLink {
  title: string;
  path: string;
  /** The status group of its first part. The slug names the icon. */
  status: { slug: string; name: string };
  /** What it asks, or the words that both share. May hold formulas. */
  note: string | null;
}

/** Problems that are related for the same reason. None of this says that one follows from another. */
export interface RelatedGroup {
  why: string;
  links: RelatedLink[];
}

const MOST_LINKS = 6;
const MOST_GROUPS = 3;
const MOST_PER_GROUP = 4;
/** With fewer links than this, the page adds its neighbors on the same list. */
const TOO_FEW = 3;
/** From a longer list only the neighbors count, so the work per page stays the same. */
const LONG = 200;
const NEIGHBORS = 4;
/** A word in more problems than this says little about any of them. */
const COMMON_WORD = 250;
/** Below this, two texts share words by chance. */
const ALIKE = 0.14;
/** How much a likeness counts across fields, where the same word often means something else. */
const OTHER_SCIENCE = 0.5;
/** The page of a disease comes first on a page that names it. */
const TO_HUB = 2;
const FROM_HUB = 0.8;
const SHARED_WORDS = 2;
const SAME_WORDS = 'words';
/** Text can be alike by chance, so it never outranks a star or a gene that both share. */
const MOST_FOR_WORDS = 0.7;
/** A word in more of one source's pages than this is how that source writes titles. */
const HOUSE_STYLE = 0.12;
const SMALL_SOURCE = 10;
/** A registered bundle of proofs of unrelated problems says nothing about them. */
const BUNDLE = 3;

type Member = { problem: Problem; at: number | undefined };
type Shares = {
  why: string;
  strength: number;
  members: Member[];
  place: Map<Problem, number>;
  /** The page that the others are about. They link to it, and not to each other. */
  hub?: Problem;
};
type Words = Map<string, { weight: number; shown: string }>;

const STOP = new Set(
  `about above after again all also and any are based because been before being between both but can
  case cases could does doing done each effect effects either enough equal even ever every exactly
  exist exists find finding first following for form found from general give given gives has have
  having how into is its large larger least less like long made make many more most much must need
  new not number numbers of off often one ones only other our over part parts problem problems
  question questions result results same set sets several should show shows small smaller some still
  study such sum than that the their them then there these they thing this those three through too
  true two under until upon use used using value values very was way well were what when where
  theory theories whether which while who whole whose why will with within without would write yes you conjecture
  conjectures theorem theorems erdos hypothesis size role among
  toward towards via per versus change changes test tests tested high low higher lower main variant
  variants statement claim question answer always never infinitely finite infinite positive integer
  integers there's let suppose prove proof constant every kourovka notebook approved early
  treatment patients adult patient cause gene autosomal dominant recessive species own material
  predicted behind order game first second third fourth fifth sixth seventh eighth ninth
  tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth`.split(
    /\s+/,
  ),
);

/** The formula signs go, because "\\le" and "x_1" are in everything. */
function wordsIn(text: string): string[][] {
  return text
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\$[^$]*\$/g, '. ')
    .split(/[^\p{L}\p{M}'’\s-]+/u)
    .map((part) => part.split(/[\s'’-]+/).filter(Boolean));
}

/** "Primes" and "prime" count as one word. */
function stem(word: string): string {
  const plain = word
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase();
  if (plain.length > 4 && plain.endsWith('ies')) return `${plain.slice(0, -3)}y`;
  return plain.length > 4 && /[^s]s$/.test(plain) ? plain.slice(0, -1) : plain;
}

/** Single words and pairs of neighbors, by stem, each with the way it was written. */
function termsOf(texts: readonly string[]): Map<string, string> {
  const terms = new Map<string, string>();
  for (const run of texts.flatMap(wordsIn)) {
    let previous: { stem: string; shown: string } | null = null;
    for (const shown of run) {
      const word = stem(shown);
      if (word.length < 4 || STOP.has(word) || STOP.has(shown.toLowerCase())) {
        previous = null;
        continue;
      }
      if (!terms.has(word)) terms.set(word, shown);
      if (previous) terms.set(`${previous.stem} ${word}`, `${previous.shown} ${shown}`);
      previous = { stem: word, shown };
    }
  }
  return terms;
}

function recordsOf(index: SiteIndex, problem: Problem) {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const ids = statements.flatMap(({ id }) => [
    ...(index.positionsByStatement.get(id) ?? []).map((p) => p.source_record_version_id),
    ...(index.versionsByStatement.get(id) ?? []).map((v) => v.source_record_version_id),
  ]);
  return [...new Set(ids)].flatMap((id) => {
    const version = index.recordVersions.get(id ?? '');
    return version ? [{ version, source: version.source_record_id.split(':')[0] ?? '' }] : [];
  });
}

function textsOf(index: SiteIndex, problem: Problem): string[] {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  return [
    problem.title,
    questionOf(index, problem.id) ?? '',
    ...(explanationOf(index, problem.id)?.terms ?? []).map(({ term }) => term),
    ...statements.flatMap(({ id }) => [
      ...(index.versionsByStatement.get(id) ?? [])
        .filter((version) => version.kind === 'natural')
        .map((version) => version.body ?? ''),
    ]),
  ];
}

function collect(index: SiteIndex) {
  const shares = new Map<string, Shares>();
  const connections = new Map<Problem, Set<string>>();
  const terms = new Map<Problem, Map<string, string>>();
  const vectors = new Map<Problem, Words>();
  const holders = new Map<string, Problem[]>();
  const sourceOf = new Map<Problem, string>();
  const lowerCase = new Set<string>();

  const add = (problem: Problem, { key, why, strength, at }: Connection) => {
    const own = connections.get(problem);
    if (own?.has(key)) return;
    if (own) own.add(key);
    else connections.set(problem, new Set([key]));
    const known = shares.get(key);
    if (known) known.members.push({ problem, at });
    else shares.set(key, { why, strength, members: [{ problem, at }], place: new Map() });
  };

  const checks = new Map<string, Problem[]>();
  for (const problem of activeProblems(index)) {
    const records = recordsOf(index, problem);
    for (const { version, source } of records) {
      for (const found of connectionsOf(source, version.fields_json, problem.title)) {
        add(problem, found);
      }
    }
    const fields = index.fieldsByProblem.get(problem.id) ?? [];
    const { tier } = must(index.fields, fields[0]?.field_id ?? '');
    for (const { id } of index.statementsByProblem.get(problem.id) ?? []) {
      for (const { claim_id } of index.claimLinksByStatement.get(id) ?? []) {
        const covered = new Set(
          index.statementsByClaim
            .get(claim_id)
            ?.map(({ statement_id }) => must(index.statements, statement_id).problem_id),
        );
        if (covered.size <= BUNDLE)
          add(problem, {
            key: `claim:${claim_id}`,
            why: 'Covered by the same claimed result',
            strength: 1,
          });
        // Elsewhere one address can hold the checks of a whole conference.
        if (tier !== 'empirical') continue;
        for (const { url, kind } of index.evidenceByClaim.get(claim_id) ?? []) {
          if (kind !== 'paper') continue;
          const list = checks.get(url);
          if (list) list.push(problem);
          else checks.set(url, [problem]);
        }
      }
    }
    if (records.some(({ source }) => NAMES_ONLY.has(source))) continue;
    const own = termsOf(textsOf(index, problem));
    terms.set(problem, own);
    sourceOf.set(problem, records[0]?.source ?? '');
    for (const [term, shown] of own) if (shown === shown.toLowerCase()) lowerCase.add(term);
  }

  const pages = new Map<string, number>();
  const uses = new Map<string, number>();
  for (const [problem, own] of terms) {
    const source = sourceOf.get(problem) ?? '';
    pages.set(source, (pages.get(source) ?? 0) + 1);
    for (const term of own.keys()) {
      const use = `${source} ${term}`;
      uses.set(use, (uses.get(use) ?? 0) + 1);
    }
  }
  for (const [problem, own] of terms) {
    const source = sourceOf.get(problem) ?? '';
    const many = pages.get(source) ?? 0;
    for (const term of own.keys()) {
      if (many >= SMALL_SOURCE && (uses.get(`${source} ${term}`) ?? 0) > many * HOUSE_STYLE) {
        own.delete(term);
        continue;
      }
      const list = holders.get(term);
      if (list) list.push(problem);
      else holders.set(term, [problem]);
    }
  }
  // Rare words count more, and long texts have no advantage. Only words that can match
  // are kept, because most words are in one text, and all of them would fill the memory.
  for (const [problem, own] of terms) {
    const words: Words = new Map();
    let length = 0;
    for (const [term, shown] of own) {
      const count = holders.get(term)?.length ?? 1;
      const weight = Math.log(terms.size / count);
      length += weight * weight;
      if (count > 1 && count <= COMMON_WORD) words.set(term, { weight, shown });
    }
    for (const word of words.values()) word.weight /= Math.sqrt(length);
    vectors.set(problem, words);
  }
  for (const [term, { length }] of holders) {
    if (length === 1 || length > COMMON_WORD) holders.delete(term);
  }

  for (const [url, problems] of checks) {
    if (new Set(problems).size < 2) continue;
    for (const problem of problems) {
      add(problem, { key: `check:${url}`, why: 'Tested again in the same study', strength: 0.9 });
    }
  }

  for (const [problem, diseases] of diseasesNamed(index, activeProblems(index))) {
    for (const { problem: hub, name } of diseases) {
      const link = { key: `about:${hub.id}`, why: `About ${name}`, strength: FROM_HUB };
      add(hub, link);
      add(problem, link);
      must(shares, link.key).hub = hub;
    }
  }

  for (const [key, share] of shares) {
    if (share.members.length < 2) {
      shares.delete(key);
      continue;
    }
    if (share.members.some(({ at }) => at !== undefined)) {
      share.members.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    }
    share.members.forEach(({ problem }, i) => {
      share.place.set(problem, i);
    });
  }
  return { shares, connections, vectors, holders, lowerCase };
}

const collected = perIndex(collect);

interface Candidate {
  score: number;
  /** The strongest thing the two share. */
  best: { key: string; score: number };
}

interface SharedWord {
  term: string;
  shown: string;
  score: number;
}

/** Kept, because a page compares its fields with those of thousands of others. */
const fieldsOf = perIndex(
  (index) =>
    new Map(
      [...index.fieldsByProblem].map(([id, fields]) => [id, fields.map((field) => field.field_id)]),
    ),
);

const fieldIds = (index: SiteIndex, problem: Problem): readonly string[] =>
  fieldsOf(index).get(problem.id) ?? [];

const isFormal = (index: SiteIndex, problem: Problem) =>
  must(index.fields, fieldIds(index, problem)[0] ?? '').tier === 'formal';

function nearness(index: SiteIndex, a: Problem, b: Problem): number {
  const here = fieldIds(index, a);
  const there = fieldIds(index, b);
  if (here.some((id) => there.includes(id))) return 1;
  return here[0]?.split('/')[0] === there[0]?.split('/')[0] ? 0.75 : OTHER_SCIENCE;
}

function candidatesFor(index: SiteIndex, problem: Problem): Map<Problem, Candidate> {
  const { shares, connections, vectors, holders, lowerCase } = collected(index);
  const found = new Map<Problem, Candidate>();
  const add = (other: Problem, key: string, score: number) => {
    const known = found.get(other);
    if (!known) {
      found.set(other, { score, best: { key, score } });
      return;
    }
    known.score += score;
    if (score > known.best.score) known.best = { key, score };
  };

  // This loop is most of the work of a page, so it only counts. The few that are shown get
  // their words from `sharedWords`.
  const alike = new Map<Problem, { score: number; singles: number; hasPlainWord: boolean }>();
  for (const [term, { weight }] of vectors.get(problem) ?? []) {
    const single = term.includes(' ') ? 0 : 1;
    const isPlain = lowerCase.has(term);
    for (const other of holders.get(term) ?? []) {
      if (other === problem) continue;
      let entry = alike.get(other);
      if (!entry) {
        entry = { score: 0, singles: 0, hasPlainWord: false };
        alike.set(other, entry);
      }
      entry.score += weight * (vectors.get(other)?.get(term)?.weight ?? 0);
      entry.singles += single;
      entry.hasPlainWord ||= isPlain;
    }
  }
  for (const [other, { score, singles, hasPlainWord }] of alike) {
    let near = nearness(index, problem, other);
    // "Linear B" and the linear speedup theorem.
    if (near === OTHER_SCIENCE && singles < 2) continue;
    if (!hasPlainWord && isFormal(index, problem)) {
      // Two theorems of Gauss are about one thing only when they are in one field.
      if (near < 1) continue;
      near = 0.6;
    }
    if (score * near < ALIKE) continue;
    add(other, SAME_WORDS, Math.min(score * near, MOST_FOR_WORDS));
  }

  for (const key of connections.get(problem) ?? []) {
    const share = shares.get(key);
    if (!share) continue;
    const { members, strength, place, hub } = share;
    if (hub) {
      if (hub !== problem) add(hub, key, TO_HUB);
      else for (const { problem: other } of members.slice(1)) add(other, key, FROM_HUB);
      continue;
    }
    const here = place.get(problem) ?? 0;
    const isLong = members.length > LONG;
    // Something that fewer share says more.
    const score = strength === 1 ? 1 : strength / Math.log2(1 + members.length) ** 0.5;
    const isOrdered = members[here]?.at !== undefined;
    const from = isLong ? Math.max(0, here - NEIGHBORS) : 0;
    const to = isLong ? here + NEIGHBORS + 1 : members.length;
    for (let i = from; i < Math.min(to, members.length); i++) {
      const other = members[i]?.problem;
      if (!other || other === problem) continue;
      const near = isOrdered || isLong ? 1 / (1 + Math.abs(i - here) / 50) : 1;
      add(other, key, score * near);
    }
  }
  return found;
}

function sharedWords(index: SiteIndex, a: Problem, b: Problem): SharedWord[] {
  const { vectors } = collected(index);
  const theirs = vectors.get(b);
  return [...(vectors.get(a) ?? [])].flatMap(([term, { weight, shown }]) => {
    const other = theirs?.get(term);
    return other ? [{ term, shown, score: weight * other.weight }] : [];
  });
}

/** "Perrault syndrome" also covers "Perrault" and "syndrome 3". */
function bothMention(words: readonly SharedWord[]): string | null {
  const used = new Set<string>();
  const shown: string[] = [];
  const longFirst = (a: SharedWord, b: SharedWord) =>
    b.score * (b.term.includes(' ') ? 2 : 1) - a.score * (a.term.includes(' ') ? 2 : 1);
  for (const word of words.toSorted(longFirst)) {
    if (shown.length === SHARED_WORDS) break;
    const parts = word.term.split(' ');
    if (parts.some((part) => used.has(part))) continue;
    for (const part of parts) used.add(part);
    shown.push(`“${word.shown}”`);
  }
  return shown.length > 0 ? `Both mention ${joinList(shown)}` : null;
}

function linkTo(index: SiteIndex, problem: Problem, words: readonly SharedWord[]): RelatedLink {
  const [lead] = leadStatements(index, problem.id);
  if (!lead) throw new Error(`${problem.id} has no statement.`);
  const { slug, name } = statusOfRule(headlineOf(index, lead).headline_rule);
  const question = questionOf(index, problem.id);
  return {
    title: inlineToText(problem.title),
    path: problemPath(problem),
    status: { slug, name },
    note: question ?? bothMention(words),
  };
}

/** For each field, the problems that a reader can follow, or all of them if there are none. */
const readable = perIndex((index) => {
  const pools = new Map<string, { pool: Problem[]; place: Map<Problem, number> }>();
  for (const { filter, problems } of fieldGroups(index)) {
    const good = problems.filter((problem) => questionOf(index, problem.id) !== null);
    const pool = good.length > TOO_FEW ? good : problems;
    pools.set(filter.field ?? '', {
      pool,
      place: new Map(pool.map((problem, i) => [problem, i])),
    });
  }
  return pools;
});

/** Different ones on each page, and the same ones on every build. */
function fromField(index: SiteIndex, problem: Problem, have: readonly Problem[]): RelatedGroup[] {
  const [field] = fieldIds(index, problem);
  const wanted = TOO_FEW - have.length;
  if (!field || wanted <= 0) return [];
  const { pool, place } = readable(index).get(field) ?? { pool: [], place: new Map() };
  // Counted as if these were not in the pool. A copy without them for every page is slow.
  const skipped = [problem, ...have]
    .flatMap((other) => place.get(other) ?? [])
    .sort((a, b) => a - b);
  const left = pool.length - skipped.length;
  let start = Number(problem.id.slice(1)) % Math.max(1, left);
  for (const at of skipped) if (at <= start) start += 1;
  const picked: Problem[] = [];
  for (let i = 0; i < pool.length && picked.length < wanted; i++) {
    const at = (start + i) % pool.length;
    const other = pool[at];
    if (other && !skipped.includes(at)) picked.push(other);
  }
  if (picked.length === 0) return [];
  return [
    {
      why: `Also in ${must(index.fields, field).name}`,
      links: picked.map((other) => linkTo(index, other, [])),
    },
  ];
}

/** A few problems worth reading next, with the reason. Worked out from what is on record. */
export function relatedProblems(index: SiteIndex, problem: Problem): RelatedGroup[] {
  const { shares } = collected(index);
  const ranked = [...candidatesFor(index, problem)].sort(([, a], [, b]) => b.score - a.score);
  const groups = new Map<string, { other: Problem; words: SharedWord[] }[]>();
  let links = 0;
  for (const [other, { best }] of ranked) {
    if (links === MOST_LINKS) break;
    const group = groups.get(best.key);
    if (group ? group.length === MOST_PER_GROUP : groups.size === MOST_GROUPS) continue;
    const words = best.key === SAME_WORDS ? sharedWords(index, problem, other) : [];
    const picked = { other, words };
    if (group) group.push(picked);
    else groups.set(best.key, [picked]);
    links += 1;
  }
  const found = [...groups].map(([key, picked]): RelatedGroup => {
    const place = shares.get(key)?.place;
    // In the order of the list, so planets read b, c, d and periods go forward in time.
    if (place) picked.sort((a, b) => (place.get(a.other) ?? 0) - (place.get(b.other) ?? 0));
    return {
      why: shares.get(key)?.why ?? 'On a similar topic',
      links: picked.map(({ other, words }) => linkTo(index, other, words)),
    };
  });
  const have = [...groups.values()].flat().map(({ other }) => other);
  return [...found, ...fromField(index, problem, have)];
}
