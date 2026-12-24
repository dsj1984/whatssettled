import {
  type Claim,
  type ClaimActor,
  DIMENSIONS,
  type Dimension,
  type EvaluatedClaim,
  type Evidence,
  type Statement,
  type VectorEntry,
} from '@whatssettled/core';
import type { Glyph } from '../brand/status-icons.ts';
import { must, type SiteIndex } from './dataset.ts';
import type { Mark } from './status-kinds.ts';
import { capitalize, formatDate, formatSaid, joinList } from './text.ts';

export const MARK_MEANINGS: readonly { mark: Mark; text: string }[] = [
  { mark: 'other', text: 'Yes, by someone other than the claimant' },
  { mark: 'claimant', text: 'Yes, by the claimant only' },
  { mark: 'none', text: 'No record found' },
  { mark: 'problem', text: 'A problem was reported' },
];

const VALUE_WORDS: Record<string, string> = {
  asserted: 'Asserted',
  withdrawn: 'Withdrawn',
  statement_only: 'Statement only, no proof',
  partial_proof: 'Partial proof',
  full_proof: 'Full proof',
  passed: 'Passed',
  partial: 'Passed in part',
  failed: 'Failed',
  no_issue_found: 'No issue found',
  issue_found: 'Issue found',
  inconclusive: 'Inconclusive',
  accepted: 'Accepted',
  contested: 'Contested',
  disputed: 'Disputed',
  refuted: 'Refuted',
  rebutted: 'Raised, then rebutted',
  superseded: 'Superseded',
  corrected: 'Corrected',
  expression_of_concern: 'Readers warned',
  retracted: 'Retracted',
  reinstated: 'Reinstated',
};

const METHOD_WORDS: Record<VectorEntry['method'], string> = {
  reported: 'As the source reports it',
  ran_checker: 'From a checker run',
  read: 'From reading it',
  extracted_by_model: 'Read from the text by AI',
  curated: 'Entered by a person',
  derived: 'Follows from another record',
};

/** A problem report wins over any number of passes, so these always decide the mark. */
const PROBLEMS = new Set([
  'withdrawn',
  'failed',
  'issue_found',
  'contested',
  'disputed',
  'refuted',
  'superseded',
  'expression_of_concern',
  'retracted',
]);
/** On record, but neither a pass nor a problem. */
const NEUTRAL = new Set(['statement_only', 'inconclusive', 'rebutted', 'corrected', 'reinstated']);
/** A pass that leaves something out, which the page has to say. */
const IN_PART = new Set(['partial', 'partial_proof']);

function valueWord(value: string): string {
  return VALUE_WORDS[value] ?? value;
}

export interface CellEntry {
  mark: Mark;
  value: string;
  who: string;
  when: string;
  /** How the value was obtained. */
  method: string;
  url: string;
}

export interface Cell {
  dimension: Dimension;
  label: string;
  mark: Mark;
  /** Newest value of each actor, the deciding one first. */
  entries: CellEntry[];
  /** Set when actors disagree, such as "1 of 3 disagrees", or the value covers only a part. */
  note: string | null;
  lead: VectorEntry | null;
}

export function actorName(index: SiteIndex, id: string): string {
  return must(index.actors, id).name;
}

export type PartyRole = ClaimActor['role'];

export interface Party {
  role: PartyRole;
  names: string;
}

/** A registered proof can formalize somebody else's paper, so the roles are kept apart. */
const PARTY_ORDER: readonly PartyRole[] = ['claimant', 'formalizer', 'submitter'];

/** Who is behind a claim, and in what role. Null when the source names nobody. */
export function partyOf(index: SiteIndex, claimId: string): Party | null {
  const actors = index.actorsByClaim.get(claimId) ?? [];
  const role = PARTY_ORDER.find((r) => actors.some((a) => a.role === r));
  if (!role) return null;
  const ids = new Set(actors.filter((a) => a.role === role).map((a) => a.actor_id));
  return { role, names: joinList([...ids].map((id) => actorName(index, id))) };
}

function when(entry: VectorEntry): string {
  return entry.asserted_at ?? entry.observed_at;
}

function markOf(entry: VectorEntry): Mark {
  if (PROBLEMS.has(entry.value)) return 'problem';
  if (NEUTRAL.has(entry.value)) return 'none';
  return entry.by_claimant ? 'claimant' : 'other';
}

/**
 * Making a claim, and writing the proof down, are acts of the people behind it.
 * A registry that reports them is not an outside check.
 */
function reportsOwnAct(index: SiteIndex, claimId: string, dimension: Dimension): boolean {
  return (
    dimension === 'claimed' ||
    (dimension === 'formalized' && partyOf(index, claimId)?.role !== 'claimant')
  );
}

/** The value that decides a cell. A claimant's rebuttal does not settle a dispute. */
function decidingValue(claim: EvaluatedClaim, dimension: Dimension): string | undefined {
  if (dimension === 'refuted') {
    if (claim.state === 'refuted') return 'refuted';
    if (claim.disputed) return 'disputed';
  }
  return claim.vector[dimension]?.value;
}

export function buildCell(index: SiteIndex, claimId: string, dimension: Dimension): Cell {
  const claim = must(index.evaluated, claimId);
  const entries = claim.vector[dimension]?.entries ?? [];
  const value = decidingValue(claim, dimension);
  // Someone other than the claimant speaks for the value when they can.
  const lead =
    entries.find((e) => e.value === value && !e.by_claimant) ??
    entries.find((e) => e.value === value) ??
    null;
  const ordered = lead ? [lead, ...entries.filter((e) => e !== lead)] : [];
  const problems = entries.filter((e) => PROBLEMS.has(e.value)).length;
  const own = reportsOwnAct(index, claimId, dimension);
  const mark = (entry: VectorEntry): Mark => {
    const found = markOf(entry);
    return own && found === 'other' ? 'claimant' : found;
  };
  const inPart = lead && IN_PART.has(lead.value) ? 'only in part' : null;
  return {
    dimension,
    label: DIMENSIONS[dimension].label,
    mark: lead ? mark(lead) : 'none',
    lead,
    note:
      problems > 0 && problems < entries.length
        ? `${problems} of ${entries.length} ${problems === 1 ? 'reports' : 'report'} a problem`
        : inPart,
    entries: ordered.map((e) => ({
      mark: mark(e),
      value: valueWord(e.value),
      who: actorName(index, e.actor_id),
      when: formatSaid(e.asserted_at, e.observed_at),
      method: `${METHOD_WORDS[e.method]}${e.method_detail ? `: ${e.method_detail}` : ''}`,
      url: e.source_url,
    })),
  };
}

export interface GlanceItem {
  mark: Mark;
  icon: Glyph;
  label: string;
  detail: string;
}

const PUBLIC_KINDS: Partial<Record<Evidence['kind'], string>> = {
  paper: 'paper',
  lean_proof: 'code',
  computation: 'computation',
  dataset: 'data',
};

export function publicEvidence(index: SiteIndex, claimId: string): string[] {
  const kinds = (index.evidenceByClaim.get(claimId) ?? [])
    .filter((e) => e.stance === 'supports')
    .flatMap((e) => PUBLIC_KINDS[e.kind] ?? []);
  return [...new Set(kinds)];
}

/** Six marks in everyday words, plus a seventh when someone has raised a problem. */
export function buildGlance(index: SiteIndex, claim: Claim): GlanceItem[] {
  const fromCell = (dimension: Dimension, label: string, about: Glyph): GlanceItem => {
    const { lead, mark, note } = buildCell(index, claim.id, dimension);
    // A reported problem matters more than what it was about, which the label says.
    const icon = mark === 'problem' ? 'alert' : about;
    if (!lead) return { mark, icon, label, detail: 'No record found' };
    const day = formatDate(when(lead));
    // A registry can report the claim, but the people behind it made it.
    const party = dimension === 'claimed' ? partyOf(index, claim.id)?.names : null;
    const said = `${party ?? actorName(index, lead.actor_id)}, ${lead.asserted_at ? day : `seen ${day}`}`;
    const word = valueWord(lead.value);
    // "Disputed: Disputed" would say it twice.
    const prefix = (mark === 'none' || mark === 'problem') && word !== label ? `${word}. ` : '';
    return { mark, icon, label, detail: `${prefix}${said}${note ? ` (${note})` : ''}` };
  };
  const evidence = publicEvidence(index, claim.id);
  const items: GlanceItem[] = [
    fromCell('claimed', 'Claimed', 'claim'),
    evidence.length > 0
      ? {
          mark: 'claimant',
          icon: 'paper',
          label: 'Proof is public',
          detail: capitalize(joinList(evidence)),
        }
      : { mark: 'none', icon: 'paper', label: 'Proof is public', detail: 'No record found' },
    fromCell('machine_checked', 'Checked by computer', 'screen'),
    fromCell('replicated', 'Re-checked by someone else', 'double'),
    fromCell('human_reviewed', 'Read by a named expert', 'eye'),
    fromCell('community_accepted', 'Accepted by the field', 'hall'),
  ];
  const disputed = buildCell(index, claim.id, 'refuted');
  if (disputed.mark === 'problem') items.push(fromCell('refuted', 'Disputed', 'alert'));
  return items;
}

/** Headline rules that mean no live claim covers the whole statement. See SPEC 3.3. */
const OPEN_RULES = new Set(['H11', 'H12', 'H13', 'H14', 'H15', 'H17']);

export function isOpen(rule: string): boolean {
  return OPEN_RULES.has(rule);
}

export function headlineOf(index: SiteIndex, statement: Statement) {
  return must(index.status, statement.id);
}

/** Main statements lead the page. A problem without one shows its first parts instead. */
export function leadStatements(index: SiteIndex, problemId: string): Statement[] {
  const all = index.statementsByProblem.get(problemId) ?? [];
  const main = all.filter((s) => s.role === 'main');
  return main.length > 0 ? main : all.slice(0, 3);
}
