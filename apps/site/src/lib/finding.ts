import type { Evidence, Problem, VectorEntry } from '@whatssettled/core';
import { z } from 'zod';
import { must, type SiteIndex } from './dataset.ts';
import { headlineOf, partyOf } from './status.ts';
import { type Mark, statusOfRule } from './status-groups.ts';
import { formatDate } from './text.ts';

/** What a source of repeat studies keeps about each one. */
const repeatSchema = z.object({
  repeat: z.enum(['replicated', 'reproduced']),
  by: z.string(),
  title: z.string(),
  result: z.enum(['passed', 'partial', 'failed']).nullable(),
  shares_authors: z.boolean().nullable(),
});

export interface RepeatStudy {
  by: string;
  title: string;
  url: string;
  /** Whether it had data of its own, which is the harder test. */
  data: string;
  mark: Mark;
  result: string;
  sameAuthors: string;
}

export interface Finding {
  paper: { by: string; url: string };
  /** The status group, by its slug. */
  status: string;
  headline: string;
  /** What the publisher has said about the paper since. */
  notice: { text: string; url: string } | null;
  /** What the paper found, in the words of the source, when it says so. */
  says: { text: string; url: string; source: string } | null;
  repeats: RepeatStudy[];
}

const DATA = { replicated: 'New data', reproduced: 'The same data' };
const RESULTS = {
  replicated: { passed: 'Found it again', partial: 'Found part of it', failed: 'Did not find it' },
  reproduced: {
    passed: 'Got the same result',
    partial: 'Raised problems',
    failed: 'Got another result',
  },
};
const NOTICES: Readonly<Record<string, string>> = {
  corrected: 'The publisher has corrected the paper',
  expression_of_concern: 'The publisher has warned readers about the paper',
  retracted: 'The paper was retracted',
  reinstated: 'The paper was retracted and later reinstated',
};

export function isFinding(index: SiteIndex, problem: Problem): boolean {
  const [first] = index.fieldsByProblem.get(problem.id) ?? [];
  return first !== undefined && must(index.fields, first.field_id).tier === 'empirical';
}

/** The one paper that a finding was reported in. */
function paperOf(index: SiteIndex, problem: Problem) {
  if (!isFinding(index, problem)) return null;
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  const [link] = index.claimLinksByStatement.get(statement?.id ?? '') ?? [];
  return statement && link ? { statement, claim: must(index.claims, link.claim_id) } : null;
}

/** "Bem (2011)", or null when this is not a finding. */
export function authorsOf(index: SiteIndex, problem: Problem): string | null {
  const paper = paperOf(index, problem);
  return paper && (partyOf(index, paper.claim.id)?.names ?? null);
}

function repeatStudy(row: Evidence): RepeatStudy[] {
  const { success, data } = repeatSchema.safeParse(row.details_json);
  if (!success) return [];
  const { repeat, result, shares_authors: shares } = data;
  const mark =
    result === null ? 'none' : result !== 'passed' ? 'problem' : shares ? 'claimant' : 'other';
  return [
    {
      by: data.by,
      title: data.title,
      url: row.url,
      data: DATA[repeat],
      mark,
      result: result === null ? 'No clear result' : RESULTS[repeat][result],
      sameAuthors: shares === null ? 'Not known' : shares ? 'Yes' : 'No',
    },
  ];
}

function noticeText(entry: VectorEntry): string {
  const on = entry.asserted_at ? `, on ${formatDate(entry.asserted_at)}` : '';
  return `${NOTICES[entry.value] ?? entry.value}${on}.`;
}

/** Null for a question of mathematics, which has a page of another kind. */
export function buildFinding(index: SiteIndex, problem: Problem): Finding | null {
  const paper = paperOf(index, problem);
  if (!paper) return null;
  const { statement, claim } = paper;
  const { headline_rule, headline_text } = headlineOf(index, statement);
  const notice = must(index.evaluated, claim.id).vector.retracted?.entries.at(-1);
  const wording = (index.versionsByStatement.get(statement.id) ?? []).at(-1);
  const record = index.recordVersions.get(wording?.source_record_version_id ?? '');
  const source = index.sources.get(record?.source_record_id.split(':')[0] ?? '');
  // With only a title to go by, the wording repeats what the heading says.
  const isDescribed = wording?.context_json.basis === 'description';
  return {
    paper: { by: authorsOf(index, problem) ?? 'The authors', url: claim.source_url },
    status: statusOfRule(headline_rule).slug,
    headline: headline_text,
    notice: notice ? { text: noticeText(notice), url: notice.source_url } : null,
    says:
      isDescribed && wording.body && source
        ? { text: wording.body, url: source.home_url, source: source.name }
        : null,
    repeats: (index.evidenceByClaim.get(claim.id) ?? []).flatMap(repeatStudy),
  };
}
