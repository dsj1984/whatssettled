import { factsOf, type Problem, type StatementFact, type Tier } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { currentPositions, positionWord, speakerName } from './disagreements.ts';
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

/** A page that rests on what lists say, and neither on a proof nor on repeat studies. */
export interface Listed {
  /** The status group, by its slug. */
  status: string;
  headline: string;
  /** The wording, without text when its source does not let us copy it. */
  says: {
    text: string | null;
    url: string | null;
    source: string | null;
    license: string | null;
  } | null;
  /** A question of mathematics, whose wording holds formulas. */
  isQuestion: boolean;
  lines: ListedLine[];
  facts: StatementFact[];
  papers: { title: string; by: string | null; url: string }[];
}

const MARKS: Readonly<Record<string, StatusMark>> = {
  confirmed: 'listed',
  assessed_high: 'listed',
  assessed_medium: 'listed',
  assessed_low: 'listed',
  refuted: 'problem',
  retracted: 'problem',
  not_replicated: 'problem',
  disputed: 'problem',
  mixed: 'problem',
  proved: 'listed',
  disproved: 'listed',
  solved_unspecified: 'listed',
};

function tierOf(index: SiteIndex, problem: Problem): Tier | null {
  const [field] = index.fieldsByProblem.get(problem.id) ?? [];
  return field ? must(index.fields, field.field_id).tier : null;
}

/** The rule that puts what a source says on the page that the source asked for. */
const OWN_PAGE = 'A9';

export function isListed(index: SiteIndex, problem: Problem): boolean {
  const tier = tierOf(index, problem);
  if (!tier) return false;
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  if (tier === 'formal') {
    return statements.every(
      ({ id }) =>
        !index.claimLinksByStatement.has(id) &&
        (index.positionsByStatement.get(id) ?? []).some((row) => row.match_rule === OWN_PAGE),
    );
  }
  // A computed result with a claim shows who checked it, which says more than a list does.
  const hasOwnPage = statements.some(({ id }) => index.claimLinksByStatement.has(id));
  if (tier === 'computational' && hasOwnPage) return false;
  return statements.some(({ id }) => index.positionsByStatement.has(id));
}

/** Null for a page of another kind. */
export function buildListed(index: SiteIndex, problem: Problem): Listed | null {
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  if (!statement || !isListed(index, problem)) return null;
  const { headline_rule, headline_text } = headlineOf(index, statement);
  const wording = (index.versionsByStatement.get(statement.id) ?? []).at(-1);
  const record = index.recordVersions.get(wording?.source_record_version_id ?? '');
  const source = index.sources.get(record?.source_record_id.split(':')[0] ?? '');
  const { url } = wording?.context_json ?? {};
  const isQuestion = tierOf(index, problem) === 'formal';
  const text = wording && wording.body !== problem.title ? wording.body : null;
  return {
    status: statusOfRule(headline_rule).slug,
    headline: headline_text,
    says:
      text !== null || isQuestion
        ? {
            text,
            url: typeof url === 'string' ? url : null,
            source: source?.name ?? null,
            license: isQuestion ? (wording?.license_spdx ?? null) : null,
          }
        : null,
    isQuestion,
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
      };
    }),
  };
}
