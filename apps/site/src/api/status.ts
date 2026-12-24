import { ADVICE, adviceFor } from './advice.ts';
import type { ProblemOut, StatementOut, Status } from './contract.ts';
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
    positions: statement?.positions ?? [],
    discrepancies: statement?.discrepancies ?? [],
    other_statements: ordered
      .filter((each) => each !== statement)
      .map(({ id, role, label, headline, url }) => ({ statement: id, role, label, headline, url })),
    advice: statement ? adviceFor(statement.headline.rule) : ADVICE.mixed,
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
    positions: entry.position ? [entry.position] : [],
    discrepancies: [],
    other_statements: [],
    advice: ADVICE.unmatched,
    url: entry.url,
  };
}
