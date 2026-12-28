import { computationalHeadline } from './computational-headline.ts';
import { DIMENSION_NAMES } from './dimensions.ts';
import { empiricalHeadline } from './empirical-headline.ts';
import { CHECKS } from './evaluate-claim.ts';
import { interpretiveHeadline } from './interpretive-headline.ts';
import { compareText } from './json.ts';
import { dissentSentence, listNames } from './names.ts';
import { currentPositions, speakerOf, type Verdict, verdictOf } from './positions.ts';
import type { Paper, Position, StatementStatus, StatusVector } from './records.ts';
import { securityHeadline } from './security-headline.ts';
import { isQuoted } from './source-words.ts';
import { claimsOnStatements, type StatementClaim } from './statement-claims.ts';
import type { Dataset } from './tables.ts';
import { type VerdictKind, verdictKindOf } from './verdict-kinds.ts';
import type { Tier } from './vocab/index.ts';
import { problemTiers } from './vocabulary-check.ts';

/**
 * Every headline rule. SPEC 3.3 and 4.11 have the tables. The site needs a line of advice, a
 * status group and a row in its tables for each, and does not compile or fails its tests without.
 */
export const HEADLINE_RULES = [
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'H7',
  'H8',
  'H9',
  'H10',
  'H11',
  'H12',
  'H13',
  'H14',
  'H15',
  'H16',
  'H17',
  'H18',
  'H19',
  'E1',
  'E2',
  'E3',
  'E4',
  'E5',
  'E6',
  'E7',
  'E8',
  'E9',
  'E10',
  'E11',
  'E12',
  'E13',
  'E14',
  'E15',
  'E16',
  'E18',
  'E19',
  'E20',
  'E21',
  'E22',
  'E23',
  'E24',
  'E25',
  'E26',
  'E27',
  'E28',
  'E29',
  'E30',
  'E31',
  'E32',
  'E33',
  'E34',
  'E35',
  'E36',
  'E37',
  'E38',
  'E39',
  'E40',
  'E41',
  'E42',
  'E43',
  'E44',
  'E45',
  'E46',
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'C6',
  'C7',
  'C8',
  'C9',
  'C10',
  'K1',
  'K2',
  'K3',
  'K4',
  'K5',
  'K6',
  'K7',
  'K8',
  'K9',
  'I1',
  'I2',
  'I3',
  'I4',
  'I5',
  'I6',
] as const;
export type HeadlineRule = (typeof HEADLINE_RULES)[number];

/** Headline rules that mean no live claim covers the whole statement. See SPEC 3.3. */
const OPEN_RULES: ReadonlySet<string> = new Set<HeadlineRule>([
  'H11',
  'H12',
  'H13',
  'H14',
  'H15',
  'H17',
  'H19',
]);

export function isOpenRule(rule: string): boolean {
  return OPEN_RULES.has(rule);
}

/**
 * Headline rules that mean a list or a prize names the question as answered, or the theory as
 * given up, and no source that we read differs.
 */
const ANSWERED_RULES: ReadonlySet<string> = new Set<HeadlineRule>([
  'H16',
  'E22',
  'E23',
  'E24',
  'C9',
  'I5',
]);

/** Problems whose main statements all count as answered. Only these can have an `outcome`. */
export function answeredProblems(
  data: Pick<Dataset, 'statements' | 'statement_status'>,
): ReadonlySet<string> {
  const rules = new Map(data.statement_status.map((row) => [row.statement_id, row.headline_rule]));
  const answered = new Set<string>();
  const rest = new Set<string>();
  for (const { id, problem_id, role, lifecycle } of data.statements) {
    if (role !== 'main' || lifecycle !== 'active') continue;
    (ANSWERED_RULES.has(rules.get(id) ?? '') ? answered : rest).add(problem_id);
  }
  return new Set([...answered].filter((id) => !rest.has(id)));
}

/** Raise this when a rule or its wording changes. It is stored with every headline. */
export const HEADLINE_RULE_VERSION = 15;

/** Everything the rules look at for one statement. */
export interface HeadlineInput {
  /** Claims about the whole statement, whatever their state. */
  readonly claims: readonly StatementClaim[];
  readonly has_partial_claim: boolean;
  /** Names of independent sources that list the statement as settled. */
  readonly settled_by: readonly string[];
  /** Names of independent sources that note a claim and still list the statement as open. */
  readonly claimed_by: readonly string[];
  /**
   * Names of independent sources that only repeat that it was open when it was asked. Empty
   * as soon as one source keeps track and lists it as open.
   */
  readonly stated_open_by: readonly string[];
  /** Whether a source lists it as open today. Without one, "open" would be our own finding. */
  readonly listed_open: boolean;
  /** What says that the statement is settled, when only an automatic reader has looked at it. */
  readonly found: Paper['kind'] | null;
  /** Whether a paper that names the problem waits to be read, or could not be read. */
  readonly unread: boolean;
  /** What each independent source says, by its name, for tiers whose rules read lists. */
  readonly listed: readonly Listed[];
  /** For each open disagreement, the word of a source that is behind. One per source. */
  readonly dissent: readonly string[];
}

export interface Listed {
  readonly name: string;
  readonly value: string;
  /** The word the source uses itself. */
  readonly word: string;
  /** Set when the word is our description, which never stands in quotation marks. */
  readonly described?: boolean;
  /** The list says it in its own name, and not in the name of somebody else. */
  readonly by_list: boolean;
  /** Set when its word rests on more than a list. */
  readonly kind?: VerdictKind | null;
}

export interface Headline {
  readonly rule: HeadlineRule;
  readonly text: string;
  readonly best_claim: StatementClaim | null;
}

/** The article is part of the name, because "independence proof" takes "An". */
const CLAIMED = {
  reports: 'A finding',
  proves: 'A proof',
  disproves: 'A disproof',
  independent: 'An independence proof',
};
const ACCEPTED = {
  reports: 'Confirmed',
  proves: 'Proved',
  disproves: 'Disproved',
  independent: 'Shown to be independent',
};

/** Highest level first. At the same level an undisputed claim, then an earlier one. */
export function byStrength(a: StatementClaim, b: StatementClaim): number {
  return (
    b.level - a.level ||
    Number(a.disputed) - Number(b.disputed) ||
    compareText(a.claimed_at ?? '9999', b.claimed_at ?? '9999') ||
    Number(a.id.slice(1)) - Number(b.id.slice(1))
  );
}

/** What a paper or a post says, when all we have is an automatic reading of it. */
export const FOUND = {
  paper: 'A paper says this is settled',
  post: 'A post says this is settled',
} as const satisfies Record<Paper['kind'], string>;

function claimHeadline(best: StatementClaim): [Headline['rule'], string] {
  const claimed = CLAIMED[best.result];
  if (best.disputed) return ['H2', `${claimed} is claimed, and the claim is disputed.`];
  switch (best.level) {
    case 6:
      return ['H3', `${ACCEPTED[best.result]}, and accepted by ${best.accepted_by}.`];
    case 5:
      return best.independently_checked
        ? [
            'H4',
            `${claimed} is claimed. Computer-checked independently and read by a named expert.`,
          ]
        : ['H5', `${claimed} is claimed and has been read by a named expert.`];
    case 4:
      return [
        'H6',
        `${claimed} is claimed and independently computer-checked.${
          best.vector.human_reviewed === null ? ' No named expert review yet.' : ''
        }`,
      ];
    case 3:
      return ['H7', `${claimed} is claimed. Only the authors' own computer check is on record.`];
    case 2:
      return [
        'H8',
        CHECKS.every((dimension) => best.vector[dimension] === null)
          ? `${claimed} is claimed. No check is on record yet.`
          : `${claimed} is claimed. No passed check is on record yet.`,
      ];
    case 1:
      return ['H9', `${claimed} is claimed, but it is not public.`];
  }
}

/** Applies the first matching rule of the table in SPEC 3.3. */
export function formalHeadline(input: HeadlineInput): Headline {
  const live = input.claims.filter((claim) => claim.state === 'live').sort(byStrength);
  const [best] = live;
  const dissent = dissentSentence(input.dissent);

  if (best) {
    const checked = live.filter((claim) => claim.level >= 3);
    const rival = checked.find((claim) => claim.result !== checked[0]?.result);
    if (checked[0] && rival) {
      const byComputer = checked[0].machine_checked && rival.machine_checked;
      const passed = byComputer ? 'Both have passed computer checks.' : 'Each has passed a check.';
      return { rule: 'H1', text: `Conflicting claims. ${passed}${dissent}`, best_claim: best };
    }
    const [rule, text] = claimHeadline(best);
    const problem = best.problem_reported ? ' A check has reported a problem.' : '';
    const wording = best.earlier_wording ? ' It is about an earlier wording of the statement.' : '';
    return { rule, text: `${text}${problem}${wording}${dissent}`, best_claim: best };
  }

  if (input.settled_by.length > 0) {
    const sources = listNames(input.settled_by);
    if (input.dissent.length === 0) {
      return { rule: 'H16', text: `Settled, according to ${sources}.`, best_claim: null };
    }
    return {
      rule: 'H10',
      text: `Listed as settled by ${sources}. We hold no proof record.${dissent}`,
      best_claim: null,
    };
  }

  const partly = input.listed.filter(({ value }) => value === 'partly_settled');
  if (partly.length > 0) {
    const text = `Settled in part, according to ${listNames(partly.map(({ name }) => name))}.`;
    return { rule: 'H18', text, best_claim: null };
  }

  // From here nearly every headline says "Open" itself, so sources that say so add nothing.
  const past = input.claims
    .filter((claim) => claim.state === 'withdrawn' || claim.state === 'refuted')
    .sort((a, b) => compareText(b.claimed_at ?? '', a.claimed_at ?? ''));
  if (past[0]) {
    return { rule: 'H11', text: `Open. An earlier claim was ${past[0].state}.`, best_claim: null };
  }
  if (input.found) {
    const text = `Open. ${FOUND[input.found]}. We know of no check of it.`;
    return { rule: 'H15', text, best_claim: null };
  }
  if (input.has_partial_claim) {
    return { rule: 'H12', text: 'Open. Partial results are claimed.', best_claim: null };
  }
  if (input.claimed_by.length > 0) {
    const notes = input.claimed_by.length === 1 ? 'notes' : 'note';
    const says = `${listNames(input.claimed_by)} ${notes} a claim. We hold no record of it.`;
    const text = input.listed_open ? `Open. ${says}` : says;
    return { rule: 'H14', text, best_claim: null };
  }
  if (input.stated_open_by.length > 0) {
    const text = `Listed as open by ${listNames(input.stated_open_by)}. We have not checked whether it still is.`;
    return { rule: 'H17', text, best_claim: null };
  }
  if (input.unread) {
    const text = 'Open. A paper names this problem, and we have not read it yet.';
    return { rule: 'H19', text, best_claim: null };
  }
  return { rule: 'H13', text: 'Open. We know of no claimed proof.', best_claim: null };
}

export interface FoundSettled {
  readonly at: string;
  readonly url: string;
  readonly kind: Paper['kind'];
}

type PapersAndClaims = Pick<
  Dataset,
  'papers' | 'paper_problems' | 'claims' | 'evidence' | 'claim_statements' | 'statement_versions'
>;

/**
 * The statements that a claim on record speaks for, by the address of its evidence and by
 * its source, with the day of the newest claim. What is on record says more than an
 * automatic reading, for example that a paper covers only a part.
 */
function statementsClaimed(dataset: PapersAndClaims): {
  byEvidence: Map<string, Set<string>>;
  bySource: Map<string, string>;
} {
  const papers = new Set(dataset.papers.map((paper) => paper.url));
  const urls = new Map<string, string[]>();
  for (const { claim_id, url } of dataset.evidence) {
    if (papers.has(url)) urls.set(claim_id, [...(urls.get(claim_id) ?? []), url]);
  }
  const paperSources = new Set(dataset.papers.map((paper) => paper.source_id));
  const claims = new Map(
    dataset.claims.flatMap(({ id, source_record_id, claimed_at }) => {
      const source = source_record_id?.split(':')[0];
      return source && claimed_at && paperSources.has(source)
        ? [[id, { source, claimed_at }] as const]
        : [];
    }),
  );
  const linked = dataset.claim_statements.filter(
    (row) => urls.has(row.claim_id) || claims.has(row.claim_id),
  );
  const versions = new Set(linked.map((row) => row.statement_version_id));
  const statementOf = new Map(
    dataset.statement_versions
      .filter((row) => versions.has(row.id))
      .map((row) => [row.id, row.statement_id]),
  );
  const byEvidence = new Map<string, Set<string>>();
  const bySource = new Map<string, string>();
  for (const { claim_id, statement_version_id } of linked) {
    const statement = statementOf.get(statement_version_id);
    if (statement === undefined) continue;
    for (const url of urls.get(claim_id) ?? []) {
      byEvidence.set(url, (byEvidence.get(url) ?? new Set()).add(statement));
    }
    const claim = claims.get(claim_id);
    if (!claim) continue;
    const key = `${claim.source} ${statement}`;
    if (compareText(bySource.get(key) ?? '', claim.claimed_at) < 0) {
      bySource.set(key, claim.claimed_at);
    }
  }
  return { byEvidence, bySource };
}

/**
 * Statements that a paper or post on record says are settled, without an unproved
 * assumption. A paper counts before a post, and then the newest. A paper that a claim
 * about the statement rests on is left to the claim. So is one that the same source had
 * published by the time it made its claim.
 */
export function settledInPapers(dataset: PapersAndClaims): Map<string, FoundSettled> {
  const { byEvidence, bySource } = statementsClaimed(dataset);
  const papers = new Map(dataset.papers.map((paper) => [paper.id, paper]));
  const found = new Map<string, FoundSettled>();
  for (const {
    paper_id,
    says,
    conditional,
    statement_ids_json,
    read_at,
  } of dataset.paper_problems) {
    const paper = papers.get(paper_id);
    if (says !== 'settles' || conditional || !paper || paper.withdrawn || !read_at) continue;
    for (const id of statement_ids_json) {
      if (byEvidence.get(paper.url)?.has(id)) continue;
      const claimedAt = bySource.get(`${paper.source_id} ${id}`);
      if (claimedAt && compareText(paper.version_date, claimedAt) <= 0) continue;
      const known = found.get(id);
      const better =
        !known ||
        (known.kind === paper.kind ? compareText(known.at, read_at) < 0 : paper.kind === 'paper');
      if (better) found.set(id, { at: read_at, url: paper.url, kind: paper.kind });
    }
  }
  return found;
}

/** The rule table for each tier. */
const RULES: Record<Tier, (input: HeadlineInput) => Headline> = {
  formal: formalHeadline,
  computational: computationalHeadline,
  empirical: empiricalHeadline,
  interpretive: interpretiveHeadline,
  security: securityHeadline,
};

const NO_RECORD = Object.fromEntries(
  DIMENSION_NAMES.map((dimension) => [dimension, null]),
) as StatusVector;

/**
 * The headline and status vector of every active statement. Run it after the
 * disagreements are computed, because open ones add a sentence.
 */
export function deriveStatuses(dataset: Dataset): StatementStatus[] {
  const tiers = problemTiers(dataset);
  const { whole, partial } = claimsOnStatements(dataset);
  const sourceName = new Map(dataset.sources.map((source) => [source.id, source.name]));
  const actorName = new Map(dataset.actors.map((actor) => [actor.id, actor.name]));
  const nameOf = (position: Position) =>
    (position.said_by === null
      ? sourceName.get(position.source_id)
      : actorName.get(position.said_by)) ?? speakerOf(position);
  const current = currentPositions(dataset);
  const currentById = new Map(current.map((position) => [position.id, position]));
  const namesFor = (verdict: Verdict): Map<string, Set<string>> => {
    const byStatement = new Map<string, Set<string>>();
    for (const position of current) {
      // A copy is the same opinion as the original, so it is not named as a source.
      if (position.derived_from_position !== null || verdictOf(position.value) !== verdict) {
        continue;
      }
      const names = byStatement.get(position.statement_id) ?? new Set();
      names.add(nameOf(position));
      byStatement.set(position.statement_id, names);
    }
    return byStatement;
  };
  const listed = new Map<string, Listed[]>();
  for (const position of current) {
    if (position.derived_from_position !== null) continue;
    const row = {
      name: nameOf(position),
      value: position.value,
      word: position.original_word,
      described: !isQuoted(position.source_id),
      by_list: position.said_by === null,
      kind: verdictKindOf(position.source_id),
    };
    listed.set(position.statement_id, [...(listed.get(position.statement_id) ?? []), row]);
  }
  /** Null for a statement that a source lists as open today. */
  const statedOpenBy = new Map<string, Set<string> | null>();
  for (const position of current) {
    if (verdictOf(position.value) === 'open') {
      statedOpenBy.set(position.statement_id, null);
    } else if (position.value === 'stated_open') {
      const names = statedOpenBy.get(position.statement_id);
      if (names === null) continue;
      statedOpenBy.set(position.statement_id, new Set(names).add(nameOf(position)));
    }
  }
  const settledBy = namesFor('settled');
  const claimedBy = namesFor('claimed');

  const inPapers = settledInPapers(dataset);
  const withdrawn = new Set(dataset.papers.filter((row) => row.withdrawn).map((row) => row.id));
  const unread = new Set(
    dataset.paper_problems
      .filter((row) => row.says === null && !withdrawn.has(row.paper_id))
      .map((row) => row.problem_id),
  );

  const behind = new Map<string, Map<string, string>>();
  for (const discrepancy of dataset.discrepancies) {
    if (discrepancy.closed_at !== null) continue;
    for (const reference of [discrepancy.left_position, discrepancy.right_ref]) {
      const position = reference === null ? undefined : currentById.get(reference);
      if (!position || ['settled', null].includes(verdictOf(position.value))) continue;
      const bySource = behind.get(discrepancy.statement_id) ?? new Map<string, string>();
      behind.set(discrepancy.statement_id, bySource.set(speakerOf(position), position.value));
    }
  }

  return dataset.statements
    .filter((statement) => statement.lifecycle === 'active')
    .map((statement) => {
      const tier = tiers.get(statement.problem_id);
      if (!tier) throw new Error(`${statement.id} is in no field, so it has no headline rules`);
      const { rule, text, best_claim } = RULES[tier]({
        claims: whole.get(statement.id) ?? [],
        has_partial_claim: partial.has(statement.id),
        settled_by: [...(settledBy.get(statement.id) ?? [])].sort(compareText),
        claimed_by: [...(claimedBy.get(statement.id) ?? [])].sort(compareText),
        stated_open_by: [...(statedOpenBy.get(statement.id) ?? [])].sort(compareText),
        listed_open: statedOpenBy.get(statement.id) === null,
        found: inPapers.get(statement.id)?.kind ?? null,
        unread: unread.has(statement.problem_id),
        listed: listed.get(statement.id) ?? [],
        dissent: [...(behind.get(statement.id)?.values() ?? [])],
      });
      return {
        statement_id: statement.id,
        headline_rule: rule,
        headline_text: text,
        best_claim_id: best_claim?.id ?? null,
        vector_json: best_claim?.vector ?? NO_RECORD,
        rule_version: HEADLINE_RULE_VERSION,
      };
    });
}
