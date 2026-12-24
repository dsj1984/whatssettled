import { factsOf, type Problem, type StatementFact, type Tier } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { currentPositions, positionWord, speakerName } from './disagreements.ts';
import { type Finding, noticeOf } from './finding.ts';
import { headlineOf, partyOf } from './status.ts';
import { type StatusMark, statusOfRule } from './status-kinds.ts';
import { capitalize, formatDate } from './text.ts';

/** What one source says, in our word and in its own. */
export interface ListedLine {
  who: string;
  /** The list that passes it on, when that is not who says it. */
  through: string | null;
  url: string;
  mark: StatusMark;
  says: string;
  word: string;
  when: string;
}

/** How to read the words of a source, and the section of "How it works" about them. */
interface Reading {
  readonly text: string;
  readonly anchor: string;
  readonly link: string;
  /** The heading over what a source says itself, or over our summary of it. */
  readonly words: string;
  readonly isQuote: boolean;
}
const READING = {
  empirical: {
    text: 'We pass on what each source says. A word such as “confirmed” follows the rules of that source, and two sources can use it differently.',
    anchor: 'lists',
    link: 'How we read lists',
    words: 'In its words',
    isQuote: true,
  },
  security: {
    text: 'We pass on what each source says. That no attack is listed, or that an agency approves it, does not show that it is safe. Sources can look at different versions, and take different time to read a new attack.',
    anchor: 'security',
    link: 'How we read these sources',
    words: 'In detail',
    isQuote: false,
  },
  interpretive: {
    text: 'We pass on the dates that each source gives, and none is marked as right. Two authors can mean different things by the same name, or go by different evidence. BC and AD dates that a source counts back from today are rounded.',
    anchor: 'periods',
    link: 'How we compare dates',
    words: 'Dates',
    isQuote: false,
  },
} as const satisfies Partial<Record<Tier, Reading>>;

/** A page that rests on what lists say, and neither on a proof nor on repeat studies. */
export interface Listed {
  /** The status group, by its slug. */
  status: string;
  headline: string;
  /** The source is null when the wording is ours. */
  says: { text: string; url: string | null; source: string | null } | null;
  lines: ListedLine[];
  facts: StatementFact[];
  papers: { title: string; by: string | null; url: string; notice: Finding['notice'] }[];
  reading: Reading;
}

const MARKS: Readonly<Record<string, StatusMark>> = {
  confirmed: 'listed',
  assessed_high: 'listed',
  assessed_medium: 'listed',
  assessed_low: 'listed',
  benefit_verified: 'listed',
  approval_withdrawn: 'problem',
  refuted: 'problem',
  retracted: 'problem',
  not_replicated: 'problem',
  disputed: 'problem',
  mixed: 'problem',
  broken: 'problem',
  partly_broken: 'problem',
  attack_reported: 'problem',
  quantum_broken: 'problem',
  not_approved: 'problem',
  being_retired: 'problem',
  approved: 'listed',
  approved_with_limits: 'listed',
  argued: 'listed',
};

export function isListed(index: SiteIndex, problem: Problem): boolean {
  const [field] = index.fieldsByProblem.get(problem.id) ?? [];
  const tier = field && must(index.fields, field.field_id).tier;
  if (!tier || tier === 'formal') return false;
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  // A computed result with a claim shows who checked it, which says more than a list does.
  const hasOwnPage = statements.some(({ id }) => index.claimLinksByStatement.has(id));
  if (tier === 'computational' && hasOwnPage) return false;
  return statements.some(({ id }) => index.positionsByStatement.has(id));
}

/** Null for a page of another kind. */
export function buildListed(index: SiteIndex, problem: Problem): Listed | null {
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  if (!statement || !isListed(index, problem)) return null;
  const [field] = index.fieldsByProblem.get(problem.id) ?? [];
  const tier = field && must(index.fields, field.field_id).tier;
  const { headline_rule, headline_text } = headlineOf(index, statement);
  const wording = (index.versionsByStatement.get(statement.id) ?? []).at(-1);
  const record = index.recordVersions.get(wording?.source_record_version_id ?? '');
  const source = index.sources.get(record?.source_record_id.split(':')[0] ?? '');
  const { url, our_words: isOurs } = wording?.context_json ?? {};
  return {
    reading: tier === 'security' || tier === 'interpretive' ? READING[tier] : READING.empirical,
    status: statusOfRule(headline_rule).slug,
    headline: headline_text,
    says:
      wording?.body && wording.body !== problem.title
        ? {
            text: wording.body,
            url: typeof url === 'string' ? url : null,
            source: isOurs ? null : (source?.name ?? null),
          }
        : null,
    lines: currentPositions(index, statement.id).map((position) => ({
      who: speakerName(index, position),
      through: position.said_by ? must(index.sources, position.source_id).name : null,
      url: position.source_url,
      mark: MARKS[position.value] ?? 'none',
      says: capitalize(positionWord(position)),
      word: position.original_word,
      when: position.asserted_at
        ? formatDate(position.asserted_at)
        : `Seen on ${formatDate(position.observed_at)}`,
    })),
    facts: wording ? factsOf(wording.context_json) : [],
    papers: (index.claimLinksByStatement.get(statement.id) ?? []).map(({ claim_id }) => {
      const claim = must(index.claims, claim_id);
      return {
        title: claim.title,
        by: partyOf(index, claim_id)?.names ?? null,
        url: claim.source_url,
        notice: noticeOf(index, claim_id),
      };
    }),
  };
}
