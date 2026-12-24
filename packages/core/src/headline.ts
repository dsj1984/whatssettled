import { DIMENSION_NAMES } from './dimensions.ts';
import { CHECKS, type EvaluatedClaim, evaluateClaims } from './evaluate-claim.ts';
import { compareText } from './json.ts';
import type { Position, StatementStatus, StatementVersion, StatusVector } from './records.ts';
import type { Dataset } from './tables.ts';
import { problemTiers } from './vocabulary-check.ts';

/** Raise this when a rule or its wording changes. It is stored with every headline. */
export const HEADLINE_RULE_VERSION = 1;

type Result = 'proves' | 'disproves' | 'independent';

interface CandidateClaim extends EvaluatedClaim {
  readonly result: Result;
  /** It was made about a formal wording that has since been replaced. */
  readonly earlier_wording: boolean;
}

/** Everything the rules look at for one statement. */
export interface HeadlineInput {
  /** Claims about the whole statement, whatever their state. */
  readonly claims: readonly CandidateClaim[];
  readonly has_partial_claim: boolean;
  /** Names of independent sources that list the statement as settled. */
  readonly settled_by: readonly string[];
  /** For each open disagreement, the word of a source that is behind. One per source. */
  readonly dissent: readonly string[];
}

export interface Headline {
  readonly rule: `H${number}`;
  readonly text: string;
  readonly best_claim: CandidateClaim | null;
}

/** The article is part of the name, because "independence proof" takes "An". */
const CLAIMED = {
  proves: 'A proof',
  disproves: 'A disproof',
  independent: 'An independence proof',
};
const ACCEPTED = {
  proves: 'Proved',
  disproves: 'Disproved',
  independent: 'Shown to be independent',
};

/** Highest level first. At the same level an undisputed claim, then an earlier one. */
function byStrength(a: CandidateClaim, b: CandidateClaim): number {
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
    .map(([value, count]) =>
      count === 1 ? ` 1 source still says ${value}.` : ` ${count} sources still say ${value}.`,
    )
    .join('');
}

function claimHeadline(best: CandidateClaim): [Headline['rule'], string] {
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
  if (input.has_partial_claim) {
    return { rule: 'H12', text: 'Open. Partial results are claimed.', best_claim: null };
  }
  return { rule: 'H13', text: 'Open. We know of no claimed proof.', best_claim: null };
}

/** The rule table for each tier. A new tier needs its own before its first field. */
const RULES = { formal: formalHeadline } as const;

const NO_RECORD = Object.fromEntries(
  DIMENSION_NAMES.map((dimension) => [dimension, null]),
) as StatusVector;

const SETTLED = new Set(['proved', 'disproved', 'solved_unspecified', 'independent']);
const BEHIND = new Set(['open', 'claimed']);

function versionNumber(version: StatementVersion): number {
  return Number(version.id.slice(version.id.indexOf('.v') + 2));
}

/** The newest position of each source on each statement, keyed by both. */
function currentPositions(dataset: Dataset): Position[] {
  const published = new Set(
    dataset.sources
      .filter((source) => source.state === 'live' || source.state === 'degraded')
      .map((source) => source.id),
  );
  const newest = new Map<string, Position>();
  for (const position of dataset.positions) {
    if (!published.has(position.source_id)) continue;
    const key = `${position.statement_id} ${position.source_id}`;
    const known = newest.get(key);
    if (known === undefined || compareText(known.observed_at, position.observed_at) < 0) {
      newest.set(key, position);
    }
  }
  return [...newest.values()];
}

/**
 * The headline and status vector of every active statement. Run it after the
 * disagreements are computed, because open ones add a sentence.
 */
export function deriveStatuses(dataset: Dataset): StatementStatus[] {
  const evaluated = evaluateClaims(dataset);
  const tiers = problemTiers(dataset);
  const versions = new Map(dataset.statement_versions.map((version) => [version.id, version]));
  const kindOf = new Map(dataset.claims.map((claim) => [claim.id, claim.kind]));
  const sourceName = new Map(dataset.sources.map((source) => [source.id, source.name]));

  // A proof of a wording that was shown to mean something else proves nothing here.
  const misstated = new Set(
    dataset.claim_statements
      .filter(
        (link) =>
          kindOf.get(link.claim_id) === 'fidelity' &&
          evaluated.get(link.claim_id)?.state === 'refuted' &&
          versions.get(link.statement_version_id)?.kind === 'formal',
      )
      .map((link) => link.statement_version_id),
  );
  const newestFormal = new Map<string, number>();
  for (const version of dataset.statement_versions) {
    if (version.kind !== 'formal') continue;
    const known = newestFormal.get(version.statement_id) ?? 0;
    newestFormal.set(version.statement_id, Math.max(known, versionNumber(version)));
  }

  const claims = new Map<string, Map<string, CandidateClaim>>();
  const partial = new Set<string>();
  for (const link of dataset.claim_statements) {
    const version = versions.get(link.statement_version_id);
    const claim = evaluated.get(link.claim_id);
    if (!version || !claim || kindOf.get(claim.id) !== 'result' || misstated.has(version.id)) {
      continue;
    }
    if (link.effect === 'partial' && claim.state === 'live') partial.add(version.statement_id);
    if (link.effect !== 'proves' && link.effect !== 'disproves' && link.effect !== 'independent') {
      continue;
    }
    const ofStatement = claims.get(version.statement_id) ?? new Map<string, CandidateClaim>();
    const earlier_wording =
      version.kind === 'formal' &&
      versionNumber(version) < (newestFormal.get(version.statement_id) ?? 0);
    // One claim can be attached to several wordings. The current one counts.
    if (ofStatement.get(claim.id)?.earlier_wording !== false) {
      ofStatement.set(claim.id, { ...claim, result: link.effect, earlier_wording });
    }
    claims.set(version.statement_id, ofStatement);
  }

  const current = currentPositions(dataset);
  const currentById = new Map(current.map((position) => [position.id, position]));
  const settledBy = new Map<string, string[]>();
  for (const position of current) {
    // A copy is the same opinion as the original, so it is not named as a source.
    if (position.derived_from_position !== null || !SETTLED.has(position.value)) continue;
    const names = settledBy.get(position.statement_id) ?? [];
    names.push(sourceName.get(position.source_id) ?? position.source_id);
    settledBy.set(position.statement_id, names);
  }

  const behind = new Map<string, Map<string, string>>();
  for (const discrepancy of dataset.discrepancies) {
    if (discrepancy.closed_at !== null) continue;
    for (const reference of [discrepancy.left_position, discrepancy.right_ref]) {
      const position = reference === null ? undefined : currentById.get(reference);
      if (!position || !BEHIND.has(position.value)) continue;
      const bySource = behind.get(discrepancy.statement_id) ?? new Map<string, string>();
      behind.set(discrepancy.statement_id, bySource.set(position.source_id, position.value));
    }
  }

  return dataset.statements
    .filter((statement) => statement.lifecycle === 'active')
    .map((statement) => {
      const tier = tiers.get(statement.problem_id);
      if (tier !== 'formal') {
        throw new Error(
          `${statement.id} is in the ${tier ?? 'unknown'} tier, which has no headline rules`,
        );
      }
      const { rule, text, best_claim } = RULES[tier]({
        claims: [...(claims.get(statement.id)?.values() ?? [])],
        has_partial_claim: partial.has(statement.id),
        settled_by: (settledBy.get(statement.id) ?? []).sort(compareText),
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
