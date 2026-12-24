import { computationalHeadline } from './computational-headline.ts';
import { DIMENSION_NAMES } from './dimensions.ts';
import { empiricalHeadline } from './empirical-headline.ts';
import { CHECKS } from './evaluate-claim.ts';
import { compareText } from './json.ts';
import { currentPositions, type Verdict, verdictOf } from './positions.ts';
import type { StatementStatus, StatusVector } from './records.ts';
import { claimsOnStatements, type StatementClaim } from './statement-claims.ts';
import type { Dataset } from './tables.ts';
import type { Tier } from './vocab/index.ts';
import { problemTiers } from './vocabulary-check.ts';

/** Raise this when a rule or its wording changes. It is stored with every headline. */
export const HEADLINE_RULE_VERSION = 3;

/** Everything the rules look at for one statement. */
export interface HeadlineInput {
  /** Claims about the whole statement, whatever their state. */
  readonly claims: readonly StatementClaim[];
  readonly has_partial_claim: boolean;
  /** Names of independent sources that list the statement as settled. */
  readonly settled_by: readonly string[];
  /** Names of independent sources that note a claim and still list the statement as open. */
  readonly claimed_by: readonly string[];
  /** A paper says it settles the statement. Only an automatic reader has looked at it. */
  readonly has_paper: boolean;
  /** For each open disagreement, the word of a source that is behind. One per source. */
  readonly dissent: readonly string[];
}

export interface Headline {
  readonly rule: `H${number}` | `E${number}` | `C${number}`;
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

function listNames(names: readonly string[]): string {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
}

function dissentSentence(dissent: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of dissent) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .sort(([a], [b]) => compareText(a, b))
    .map(([value, count]) => {
      const says = count === 1 ? '1 source still says' : `${count} sources still say`;
      return ` ${says} ${value === 'claimed' ? 'open, with a proof claimed' : value}.`;
    })
    .join('');
}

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
    return {
      rule: 'H10',
      text: `Listed as settled by ${sources}. We hold no proof record.${dissent}`,
      best_claim: null,
    };
  }

  // From here the headline itself says "Open", so sources that say so add nothing.
  const past = input.claims
    .filter((claim) => claim.state === 'withdrawn' || claim.state === 'refuted')
    .sort((a, b) => compareText(b.claimed_at ?? '', a.claimed_at ?? ''));
  if (past[0]) {
    return { rule: 'H11', text: `Open. An earlier claim was ${past[0].state}.`, best_claim: null };
  }
  if (input.has_paper) {
    const text = 'Open. A paper says it settles this. We know of no check of it.';
    return { rule: 'H15', text, best_claim: null };
  }
  if (input.has_partial_claim) {
    return { rule: 'H12', text: 'Open. Partial results are claimed.', best_claim: null };
  }
  if (input.claimed_by.length > 0) {
    const notes = input.claimed_by.length === 1 ? 'notes' : 'note';
    const text = `Open. ${listNames(input.claimed_by)} ${notes} a claim. We hold no record of it.`;
    return { rule: 'H14', text, best_claim: null };
  }
  return { rule: 'H13', text: 'Open. We know of no claimed proof.', best_claim: null };
}

/** Statements that a paper on record says it settles, without an unproved assumption. */
export function settledInPapers(
  dataset: Pick<Dataset, 'papers' | 'paper_problems'>,
): Map<string, { at: string; url: string }> {
  const papers = new Map(dataset.papers.map((paper) => [paper.id, paper]));
  const found = new Map<string, { at: string; url: string }>();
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
      const known = found.get(id);
      if (!known || compareText(known.at, read_at) < 0) {
        found.set(id, { at: read_at, url: paper.url });
      }
    }
  }
  return found;
}

/** The rule table for each tier. A new tier needs its own before its first field. */
const RULES: Partial<Record<Tier, (input: HeadlineInput) => Headline>> = {
  formal: formalHeadline,
  computational: computationalHeadline,
  empirical: empiricalHeadline,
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
      names.add(sourceName.get(position.source_id) ?? position.source_id);
      byStatement.set(position.statement_id, names);
    }
    return byStatement;
  };
  const settledBy = namesFor('settled');
  const claimedBy = namesFor('claimed');

  const inPapers = settledInPapers(dataset);

  const behind = new Map<string, Map<string, string>>();
  for (const discrepancy of dataset.discrepancies) {
    if (discrepancy.closed_at !== null) continue;
    for (const reference of [discrepancy.left_position, discrepancy.right_ref]) {
      const position = reference === null ? undefined : currentById.get(reference);
      if (!position || ['settled', null].includes(verdictOf(position.value))) continue;
      const bySource = behind.get(discrepancy.statement_id) ?? new Map<string, string>();
      behind.set(discrepancy.statement_id, bySource.set(position.source_id, position.value));
    }
  }

  return dataset.statements
    .filter((statement) => statement.lifecycle === 'active')
    .map((statement) => {
      const tier = tiers.get(statement.problem_id);
      const rules = tier && RULES[tier];
      if (!rules) {
        throw new Error(
          `${statement.id} is in the ${tier ?? 'unknown'} tier, which has no headline rules`,
        );
      }
      const { rule, text, best_claim } = rules({
        claims: whole.get(statement.id) ?? [],
        has_partial_claim: partial.has(statement.id),
        settled_by: [...(settledBy.get(statement.id) ?? [])].sort(compareText),
        claimed_by: [...(claimedBy.get(statement.id) ?? [])].sort(compareText),
        has_paper: inPapers.has(statement.id),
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
