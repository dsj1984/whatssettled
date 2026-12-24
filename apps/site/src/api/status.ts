import { ADVICE, adviceFor } from './advice.ts';
import type { ClaimOut, ProblemOut, StatementOut, Status } from './contract.ts';
import type { Target, UnmatchedEntry } from './stored.ts';

type Unstamped = Omit<Status, 'data_as_of' | 'license'>;

/** Rules that tie an identifier to a question and not to one exact wording of it. */
const LOOSE_RULES = new Set(['A4', 'cites']);

const ROLE_ORDER = ['main', 'part', 'variant', 'special_case', 'generalization'];

/** Main statements first, as on the page of the problem. */
export function inReadingOrder(statements: readonly StatementOut[]): StatementOut[] {
  return statements.toSorted((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
}

function vectorOf(statement: StatementOut): Status['vector'] {
  const cells = Object.entries(statement.vector).map(([dimension, cell]) => {
    if (!cell) return [dimension, null];
    const behind = cell.entries.filter((entry) => entry.value === cell.value);
    const dates = behind.flatMap((entry) => entry.asserted_at ?? []).sort();
    return [
      dimension,
      {
        value: cell.value,
        actors: behind.map((entry) => entry.actor_id),
        by_claimant_only: behind.every((entry) => entry.by_claimant),
        asserted_at: dates.at(-1) ?? null,
      },
    ];
  });
  return Object.fromEntries(cells) as Status['vector'];
}

/** Claims about any of the statements, the strongest first. */
function claimsOn(problem: ProblemOut, statements: readonly StatementOut[]): Status['claims'] {
  const ids = new Set(statements.map(({ id }) => id));
  const coversOne = (claim: ClaimOut) =>
    claim.statements.some(({ statement, effect }) => ids.has(statement) && effect !== 'partial');
  return problem.claims
    .filter((claim) => claim.statements.some(({ statement }) => ids.has(statement)))
    .toSorted(
      (a, b) =>
        Number(b.state === 'live') - Number(a.state === 'live') ||
        Number(coversOne(b)) - Number(coversOne(a)) ||
        b.level - a.level ||
        (a.claimed_at ?? '').localeCompare(b.claimed_at ?? ''),
    )
    .map((claim) => ({
      claim: claim.id,
      title: claim.title,
      statements: claim.statements
        .filter(({ statement }) => ids.has(statement))
        .map(({ statement, effect }) => ({ statement, effect })),
      actors: claim.actors.map(({ name, role }) => ({ name, role })),
      state: claim.state,
      level: claim.level,
      disputed: claim.disputed,
      not_shown: claim.not_shown,
      checks: claim.assertions
        .filter(({ dimension }) => dimension !== 'claimed')
        .map(({ dimension, value, actor_name }) => ({ dimension, value, actor_name })),
      reviews: claim.reviews.map(({ reviewer_name, scope }) => ({ reviewer_name, scope })),
      source_url: claim.source_url,
    }));
}

function linkTo(statement: StatementOut): Status['other_statements'][number] {
  const { id, role, label, headline, discrepancies, url } = statement;
  return {
    statement: id,
    role,
    label,
    lean_names: [...new Set(statement.versions.flatMap(({ lean_name }) => lean_name ?? []))],
    headline,
    positions: statement.positions.map(({ source, value, independent }) => ({
      source,
      value,
      independent,
    })),
    discrepancies,
    url,
  };
}

/** The answer when every target belongs to one problem. */
export function matchedStatus(
  ref: string,
  targets: readonly Target[],
  problem: ProblemOut,
): Unstamped {
  const ordered = inReadingOrder(problem.statements);
  const named = new Set(targets.flatMap((target) => target.statement ?? []));
  // "Strong BSD" and "smooth Poincaré" are names of one variant, and we do not know which.
  const isLooseName = targets.every(({ rule }) => rule === 'name');
  const meant = ordered.filter(({ id, role }) =>
    named.size > 0 ? named.has(id) : isLooseName || role === 'main',
  );
  const [first = ordered[0]] = meant;
  if (!first) throw new Error(`${problem.id} has no statement`);
  // One headline for several statements would be wrong about some of them.
  const agrees = meant.every(({ headline }) => headline.text === first.headline.text);
  const statement = agrees ? first : null;
  const sameRule = meant.every(({ headline }) => headline.rule === first.headline.rule);
  const target = targets.find((each) => each.statement === first.id) ?? targets[0];
  const isExact =
    ordered.length === 1 ||
    (named.size === 1 && targets.every((each) => each.statement && !LOOSE_RULES.has(each.rule)));
  return {
    ref,
    field: problem.fields[0] ?? null,
    tier: problem.tier,
    title: problem.title,
    label: statement?.label ?? null,
    match: {
      statement: statement?.id ?? null,
      problem: problem.id,
      scope: isExact ? 'statement' : 'problem',
      rule: target?.rule ?? null,
      record: target?.record ?? null,
      redirected_from: target?.redirected_from ?? null,
    },
    headline: statement?.headline ?? null,
    vector: statement ? vectorOf(statement) : null,
    claims: claimsOn(problem, meant),
    positions: statement?.positions ?? null,
    discrepancies: [...new Set(meant.flatMap(({ discrepancies }) => discrepancies))].sort(),
    other_statements: ordered.filter((each) => each !== statement).map(linkTo),
    // Headlines can differ in a detail, such as which source is behind, and need the same advice.
    advice: sameRule ? adviceFor(first.headline.rule) : ADVICE.mixed,
    caution: problem.caution,
    url: statement?.url ?? problem.url,
  };
}

/** The answer when a source lists it and we have not matched it. */
export function unmatchedStatus(ref: string, record: string, entry: UnmatchedEntry): Unstamped {
  return {
    ref,
    field: null,
    tier: null,
    title: entry.title,
    label: null,
    match: {
      statement: null,
      problem: null,
      scope: 'record',
      rule: null,
      record,
      redirected_from: null,
    },
    headline: null,
    vector: null,
    claims: [],
    positions: entry.position ? [entry.position] : [],
    discrepancies: [],
    other_statements: [],
    advice: ADVICE.unmatched,
    caution: null,
    url: entry.url,
  };
}
