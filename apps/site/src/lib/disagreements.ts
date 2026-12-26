import {
  type Claim,
  type Discrepancy,
  type Position,
  type Source,
  type Statement,
  statementPath,
  VERDICT_WORDS,
  verdictKindOf,
} from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { claimSentences } from './sentences.ts';
import { capitalize, countWord, type Rich, type RichPart, shortVersion, withPart } from './text.ts';

/** Reader wording and order for each type. The order is the ranking in SPEC 3.7. */
export const DISAGREEMENT_TYPES = [
  {
    id: 'position_conflict',
    slug: 'different-answers',
    filter: 'Different answers',
    kind: 'Sources give different answers',
  },
  {
    id: 'review_pending',
    slug: 'proof-awaiting-a-reader',
    filter: 'Proof awaiting a reader',
    kind: 'One source counts a proof that another has not accepted yet',
  },
  {
    id: 'evidence_ahead',
    slug: 'proof-not-reflected',
    filter: 'Proof not reflected yet',
    kind: 'A checked proof is on record that is not reflected everywhere yet',
  },
  {
    id: 'variant_mismatch',
    slug: 'different-versions',
    filter: 'Different versions',
    kind: 'Sources are talking about different versions',
  },
  {
    id: 'claim_disputed',
    slug: 'disputed-proofs',
    filter: 'Disputed proofs',
    kind: 'The proof itself is disputed',
  },
  {
    id: 'prize_lag',
    slug: 'prize-timetable',
    filter: 'Prize timetable',
    kind: 'The prize process has its own rules and timetable',
  },
  {
    id: 'internal_conflict',
    slug: 'listed-twice',
    filter: 'Listed twice',
    kind: 'One source lists this twice, with different answers',
  },
  {
    id: 'stale_copy',
    slug: 'out-of-date-copies',
    filter: 'Out-of-date copies',
    kind: 'One source copied another before it changed',
  },
] as const;
export type DisagreementType = (typeof DISAGREEMENT_TYPES)[number];

/** Above this many, one source's stale copies become a single line on the main list. */
export const STALE_GROUP_SIZE = 5;

export interface Disagreement {
  id: string;
  type: DisagreementType;
  problemId: string;
  problemTitle: string;
  statementId: string;
  /** Null for the main or only part, where the label would only repeat the title. */
  statementLabel: string | null;
  kind: string;
  left: Rich;
  right: Rich;
  /** The day we first saw it. The sources may have differed for years before. */
  seen: string;
  sourceIds: string[];
}

export const POSITION_WORDS: Record<string, string> = {
  open: 'open',
  stated_open: 'open when it was listed',
  claimed: 'open, with a claim noted',
  proved: 'proved',
  disproved: 'disproved',
  solved_unspecified: 'solved',
  independent: 'undecidable from the usual axioms',
  prize_undecided: 'prize undecided',
  prize_awarded: 'prize awarded',
  reported: 'reported',
  candidate: 'a candidate',
  confirmed: 'confirmed',
  refuted: 'refuted',
  retracted: 'retracted',
  partly_settled: 'settled in part',
  discarded: 'discarded',
  awarded: 'awarded',
  not_replicated: 'not found',
  mixed: 'mixed results',
  disputed: 'disputed',
  reproduced: 'reproduced',
  not_reproduced: 'not reproduced',
  superseded: 'replaced by a newer one',
  assessed_high: 'high confidence',
  assessed_medium: 'medium confidence',
  assessed_low: 'low confidence',
  approved_early: 'approved early, trials not finished',
  benefit_verified: 'approved early, benefit confirmed',
  approval_withdrawn: 'approval withdrawn',
  broken: 'broken',
  partly_broken: 'broken in some versions',
  attack_reported: 'a serious weakness',
  quantum_broken: 'breakable by a quantum computer',
  flaws_reported: 'smaller or unconfirmed flaws',
  no_attack_listed: 'no attack listed',
  approved: 'approved',
  approved_with_limits: 'approved for some uses',
  being_retired: 'being phased out',
  not_approved: 'not approved',
  argued: 'gives dates',
};

export function positionWord(position: Position): string {
  const kind = verdictKindOf(position.source_id);
  return (
    (kind && VERDICT_WORDS[kind][position.value]) ??
    POSITION_WORDS[position.value] ??
    position.value
  );
}

/** What each source says now, with the ones that speak for themselves first. */
export function currentPositions(index: SiteIndex, statementId: string): Position[] {
  return (index.positionsByStatement.get(statementId) ?? []).toSorted(
    (a, b) => Number(a.derived_from_position !== null) - Number(b.derived_from_position !== null),
  );
}

export function copiesOf(index: SiteIndex, position: Position): Position[] {
  return currentPositions(index, position.statement_id).filter(
    (p) => p.derived_from_position === position.id && p.value === position.value,
  );
}

function sourceOf(index: SiteIndex, position: Position): Source {
  return must(index.sources, position.source_id);
}

/** Who says it: the source, or the party whose verdict it passes on. */
export function speakerName(index: SiteIndex, position: Position): string {
  return position.said_by
    ? must(index.actors, position.said_by).name
    : sourceOf(index, position).name;
}

function sourceLink(index: SiteIndex, position: Position): RichPart {
  return { text: speakerName(index, position), href: position.source_url };
}

function positionSentence(index: SiteIndex, position: Position): Rich {
  const copies = copiesOf(index, position);
  const parts: RichPart[] = [sourceLink(index, position)];
  copies.forEach((copy, i) => {
    parts.push(i === copies.length - 1 ? ' and ' : ', ', sourceLink(index, copy));
  });
  if (copies.length > 0)
    parts.push(copies.length === 1 ? ', which copies it,' : ', which copy it,');
  parts.push(
    copies.length > 0 ? ' say ' : ' says ',
    { text: positionWord(position), strong: true },
    '.',
  );
  if (position.derived_from_position) {
    const record = position.source_record_version_id
      ? index.recordVersions.get(position.source_record_version_id)
      : undefined;
    const upstream = index.positions.get(position.derived_from_position);
    if (upstream) {
      parts.push(` It copied ${sourceOf(index, upstream).name}`);
      parts.push(
        record?.derived_version ? ` at version ${shortVersion(record.derived_version)}.` : '.',
      );
    }
  }
  return parts;
}

/**
 * Sources that give one answer against the same other side make one
 * disagreement, not one each. A copy, or a source that others copy, stays on its
 * own, because its sentence says so.
 */
export function groupRows(index: SiteIndex, rows: readonly Discrepancy[]): Discrepancy[][] {
  const groups = new Map<string, Discrepancy[]>();
  for (const row of rows) {
    const left = row.left_position ? must(index.positions, row.left_position) : null;
    const joins =
      left &&
      row.type === 'position_conflict' &&
      !left.derived_from_position &&
      copiesOf(index, left).length === 0;
    // A checked proof that several registries miss is one gap, whatever they say.
    const missed = left && row.type === 'evidence_ahead';
    const key = missed
      ? ['missed', row.statement_id, row.right_ref].join('|')
      : joins
        ? [row.statement_id, row.right_ref, left.value].join('|')
        : row.id;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()];
}

function sentencesOf(index: SiteIndex, positions: readonly Position[]): Rich {
  return positions.flatMap((p, i) => [...(i > 0 ? [' '] : []), ...positionSentence(index, p)]);
}

/** "A and B say open." for sources that do not copy each other. */
function sharedSentence(index: SiteIndex, positions: readonly Position[]): Rich {
  const [first] = positions;
  if (!first) return [];
  if (positions.length === 1) return positionSentence(index, first);
  const names = positions.flatMap((p, i) => [
    ...(i === 0 ? [] : [i === positions.length - 1 ? ' and ' : ', ']),
    sourceLink(index, p),
  ]);
  return [...names, ' say ', { text: positionWord(first), strong: true }, '.'];
}

function registryCount(index: SiteIndex, lefts: readonly Position[]): number {
  return lefts.reduce((n, left) => n + 1 + copiesOf(index, left).length, 0);
}

function kindSentence(
  index: SiteIndex,
  type: DisagreementType,
  lefts: readonly Position[],
): string {
  if (type.id !== 'evidence_ahead' || lefts.length === 0) return type.kind;
  const n = registryCount(index, lefts);
  return n === 1
    ? 'A checked proof is on record that a registry does not reflect yet'
    : `A checked proof is on record that ${countWord(n)} registries do not reflect yet`;
}

/** A claim about another version says so first, because that is the whole difference. */
function aboutClaim(index: SiteIndex, claim: Claim, statement: Statement): Rich {
  const links = index.statementsByClaim.get(claim.id) ?? [];
  const other = links.find((l) => l.statement_id !== statement.id);
  if (!other || links.some((l) => l.statement_id === statement.id)) {
    return claimSentences(index, claim, statement);
  }
  const actual = must(index.statements, other.statement_id);
  return [
    'The claim is about a different version: ',
    {
      text: actual.label,
      href: statementPath(must(index.problems, actual.problem_id), actual.id),
    },
    '. ',
    ...claimSentences(index, claim, actual),
  ];
}

/** Takes one group from `groupRows`. */
export function buildDisagreement(index: SiteIndex, rows: readonly Discrepancy[]): Disagreement {
  const [row] = rows;
  if (!row) throw new Error('A disagreement needs at least one record.');
  const type = DISAGREEMENT_TYPES.find((t) => t.id === row.type);
  if (!type) throw new Error(`Unknown disagreement type: ${row.type}`);
  const statement = must(index.statements, row.statement_id);
  const problem = must(index.problems, statement.problem_id);
  const lefts = rows.flatMap((r) =>
    r.left_position ? [must(index.positions, r.left_position)] : [],
  );
  const left = lefts[0] ?? null;
  const claim = index.claims.get(row.right_ref);
  const rightPosition = index.positions.get(row.right_ref);
  if (!claim && !rightPosition) throw new Error(`Discrepancy ${row.id} has no right side.`);

  const sources = [...lefts, rightPosition].flatMap((p) => (p ? [p, ...copiesOf(index, p)] : []));
  const parts = index.statementsByProblem.get(problem.id) ?? [];
  const mains = parts.filter((s) => s.role === 'main');
  // The only main part is what the title already names.
  const named = parts.length > 1 && !(mains.length === 1 && mains[0]?.id === statement.id);
  let leftText: Rich =
    type.id === 'evidence_ahead' ? sentencesOf(index, lefts) : sharedSentence(index, lefts);
  if (!left && claim) {
    const views = currentPositions(index, statement.id).filter((p) => !p.derived_from_position);
    leftText =
      views.length > 0
        ? sentencesOf(index, views)
        : ['No registry we track has a view on this version.'];
  }
  return {
    id: row.id,
    type,
    problemId: problem.id,
    problemTitle: problem.title,
    statementId: statement.id,
    statementLabel: named ? statement.label : null,
    kind: kindSentence(index, type, lefts),
    left: leftText,
    right: claim
      ? aboutClaim(index, claim, statement)
      : rightPosition
        ? positionSentence(index, rightPosition)
        : [],
    seen: rows.map((r) => r.first_seen).toSorted()[0] ?? row.first_seen,
    sourceIds: [...new Set(sources.map((p) => p.source_id))],
  };
}

/** Every open disagreement, most important first. */
export const listDisagreements = perIndex((index): Disagreement[] => {
  const featured = (statementId: string): number => {
    const { problem_id } = must(index.statements, statementId);
    return must(index.problems, problem_id).featured_rank ?? Number.POSITIVE_INFINITY;
  };
  const typeRank = (type: string) => DISAGREEMENT_TYPES.findIndex((t) => t.id === type);
  // A question people know by name says more than one of its variants.
  const isMain = (statementId: string) => must(index.statements, statementId).role === 'main';
  const rows = index.data.discrepancies
    .filter((d) => d.closed_at === null)
    .toSorted(
      (a, b) =>
        Number(featured(b.statement_id) !== Number.POSITIVE_INFINITY) -
          Number(featured(a.statement_id) !== Number.POSITIVE_INFINITY) ||
        typeRank(a.type) - typeRank(b.type) ||
        Number(isMain(b.statement_id)) - Number(isMain(a.statement_id)) ||
        b.first_seen.localeCompare(a.first_seen) ||
        a.id.localeCompare(b.id),
    );
  return groupRows(index, rows).map((group) => buildDisagreement(index, group));
});

/** Everything that sources say differently about one problem. */
export interface SplitProblem {
  id: string;
  title: string;
  reasons: Disagreement[];
  seen: string;
}

/**
 * One entry for each problem, those that are featured first. After them the whole fields take
 * turns, because one list can bring hundreds and would fill the first pages alone.
 */
export function byProblem(index: SiteIndex, all: readonly Disagreement[]): SplitProblem[] {
  const featured: SplitProblem[] = [];
  const turns = new Map<string, SplitProblem[]>();
  for (const [id, reasons] of Map.groupBy(all, (d) => d.problemId)) {
    const problem = must(index.problems, id);
    const seen = reasons.map((d) => d.seen).toSorted()[0] ?? '';
    const entry = { id, title: problem.title, reasons, seen };
    const field = index.fieldsByProblem.get(id)?.[0]?.field_id.split('/')[0] ?? '';
    if (problem.featured_rank !== null) featured.push(entry);
    else turns.set(field, [...(turns.get(field) ?? []), entry]);
  }
  const longest = Math.max(0, ...[...turns.values()].map((entries) => entries.length));
  const mixed = Array.from({ length: longest }, (_, i) =>
    [...turns.values()].flatMap((entries) => entries[i] ?? []),
  );
  return [...featured, ...mixed.flat()];
}

export interface StaleGroup {
  sourceId: string;
  sourceName: string;
  count: number;
}

/** Folds large batches of stale copies into one line per source, so they bury nothing. */
export function foldStaleCopies(
  index: SiteIndex,
  all: readonly Disagreement[],
): { shown: Disagreement[]; groups: StaleGroup[] } {
  const bySource = new Map<string, Disagreement[]>();
  for (const d of all) {
    const source = d.sourceIds[0];
    if (d.type.id !== 'stale_copy' || !source) continue;
    bySource.set(source, [...(bySource.get(source) ?? []), d]);
  }
  const big = [...bySource].filter(([, items]) => items.length > STALE_GROUP_SIZE);
  const folded = new Set(big.flatMap(([, items]) => items.map((d) => d.id)));
  return {
    shown: all.filter((d) => !folded.has(d.id)),
    groups: big.map(([sourceId, items]) => ({
      sourceId,
      sourceName: must(index.sources, sourceId).name,
      count: items.length,
    })),
  };
}

export interface DifferNote {
  title: string;
  paragraphs: Rich[];
}

/** The "sources differ" box on a problem page. */
export function buildDifferNote(index: SiteIndex, rows: readonly Discrepancy[]): DifferNote {
  const d = buildDisagreement(index, rows);
  const lefts = rows.flatMap((r) =>
    r.left_position ? [must(index.positions, r.left_position)] : [],
  );
  if (d.type.id !== 'evidence_ahead' || lefts.length === 0) {
    return { title: withPart(d.kind, d.statementLabel), paragraphs: [d.left, d.right] };
  }
  const body: RichPart[] = [];
  for (const left of lefts) {
    const copies = copiesOf(index, left);
    const original = sourceOf(index, left).name;
    body.push(sourceLink(index, left), ` says “${left.original_word}”. `);
    for (const copy of copies) {
      body.push(
        sourceLink(index, copy),
        ` says “${copy.original_word}” too, but it copies ${original}. `,
      );
    }
    if (copies.length > 0) {
      body.push(`So this is one opinion and not ${countWord(copies.length + 1)}. `);
    }
  }
  const n = registryCount(index, lefts);
  const missing = { 1: 'it does not reflect', 2: 'neither reflects' }[n] ?? 'none of them reflects';
  body.push(`A checked proof is on record that ${missing} yet.`);
  const words = new Set(lefts.map(positionWord));
  const word = words.size === 1 ? [...words][0] : 'open';
  return {
    title: withPart(
      `${capitalize(countWord(n))} ${n === 1 ? 'registry still lists' : 'registries still list'} this as ${word}`,
      d.statementLabel,
    ),
    paragraphs: [body],
  };
}
