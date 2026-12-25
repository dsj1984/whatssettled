import type { Evidence, Problem, Tier } from '@whatssettled/core';
import { z } from 'zod';
import { must, type SiteIndex } from './dataset.ts';
import { headlineOf, partyOf } from './status.ts';
import { type Mark, statusOfRule } from './status-kinds.ts';
import { formatDate } from './text.ts';

/** What a source of repeat studies keeps about each one. */
const repeatSchema = z.object({
  repeat: z.enum(['replicated', 'reproduced']),
  by: z.string(),
  title: z.string(),
  result: z.enum(['passed', 'partial', 'failed']).nullable(),
  shares_authors: z.boolean().nullable(),
  /** What the check measured, in words, when that says more than whether it passed. */
  got: z.string().nullish(),
});

/** What the publisher said about a paper after it came out. */
export interface Notice {
  text: string;
  url: string;
}

export interface RepeatStudy {
  by: string;
  title: string;
  url: string;
  /** Whether it had data or a way of its own, which is the harder test. */
  data: string;
  got: string | null;
  mark: Mark;
  result: string;
  sameAuthors: string;
  notice: Notice | null;
}

/** What differs between a study of people and a result that a computer gave. */
interface Wording {
  readonly caption: string;
  readonly heading: string;
  readonly study: string;
  readonly data: string;
  readonly own: string;
  readonly says: string;
  readonly advice: string;
  /** The section of "How it works" about it. */
  readonly anchor: string;
}

export interface Finding {
  words: Wording;
  paper: { by: string; url: string };
  /** The status group, by its slug. */
  status: string;
  headline: string;
  /** What the publisher has said about the paper since. */
  notice: Notice | null;
  /** What the paper found, in the words of the source, when it says so. */
  says: { text: string; url: string; source: string } | null;
  repeats: RepeatStudy[];
  /** Who decided how each check came out: the source of the check, or we by comparing. */
  basis: string;
}

type Kind = 'empirical' | 'computational';
const SAME = { passed: 'Got the same result', failed: 'Got another result' };
const DATA = {
  empirical: { replicated: 'New data', reproduced: 'The same data' },
  computational: { replicated: 'In their own way', reproduced: 'The same code, test or steps' },
};
const RESULTS = {
  empirical: {
    replicated: {
      passed: 'Found it again',
      partial: 'Found part of it',
      failed: 'Did not find it',
    },
    reproduced: { ...SAME, partial: 'Raised problems' },
  },
  computational: {
    replicated: { ...SAME, partial: 'Got part of the result' },
    reproduced: { ...SAME, partial: 'Got part of the result' },
  },
};
const WORDS: Readonly<Record<Kind, Wording>> = {
  empirical: {
    anchor: 'findings',
    heading: 'Studies that tried it again',
    caption: 'Each study on record, and what it found',
    study: 'Study',
    data: 'Data',
    own: 'Shares an author with the paper',
    says: 'What was tested',
    advice:
      'A paper often reports several findings, and a later study may test only one of them. A study that did not find the effect does not prove that there is none: its people, place or methods can differ. A study that did find it does not prove the explanation behind it.',
  },
  computational: {
    anchor: 'results',
    heading: 'Who checked it',
    caption: 'Each check on record, and what came out',
    study: 'Check',
    data: 'How',
    own: 'By the people who reported it',
    says: 'What was reported',
    advice:
      'Getting the same result shows that the code or the test does what was reported. It does not show that the method is a good one, or that it works elsewhere. Another result does not prove a mistake either: a different version, setting or machine can be the reason.',
  },
};
const NOTICES: Readonly<Record<string, string>> = {
  corrected: 'The publisher has corrected the paper',
  expression_of_concern: 'The publisher has warned readers about the paper',
  retracted: 'The paper was retracted',
  reinstated: 'The paper was retracted and later reinstated',
};

function kindOf(index: SiteIndex, problem: Problem): Kind | null {
  const [first] = index.fieldsByProblem.get(problem.id) ?? [];
  const tier: Tier | null = first ? must(index.fields, first.field_id).tier : null;
  return tier === 'empirical' || tier === 'computational' ? tier : null;
}

export function isFinding(index: SiteIndex, problem: Problem): boolean {
  return kindOf(index, problem) !== null;
}

/** The one paper that a finding was reported in. */
function paperOf(index: SiteIndex, problem: Problem) {
  const kind = kindOf(index, problem);
  if (!kind) return null;
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  const [link] = index.claimLinksByStatement.get(statement?.id ?? '') ?? [];
  return statement && link ? { kind, statement, claim: must(index.claims, link.claim_id) } : null;
}

/** "Bem (2011)", or null when this is not a finding. */
export function authorsOf(index: SiteIndex, problem: Problem): string | null {
  const paper = paperOf(index, problem);
  return paper && (partyOf(index, paper.claim.id)?.names ?? null);
}

const noticeSchema = z.object({
  notice: z.object({ value: z.string(), on: z.string().nullable(), url: z.string() }),
});

function wordNotice(value: string, on: string | null, url: string): Notice {
  return { text: `${NOTICES[value] ?? value}${on ? `, on ${formatDate(on)}` : ''}.`, url };
}

/** The same for a paper that is evidence for or against a claim. */
export function evidenceNotice({ details_json }: Evidence): (Notice & { value: string }) | null {
  const { data } = noticeSchema.safeParse(details_json);
  if (!data) return null;
  const { value, on, url } = data.notice;
  return { value, ...wordNotice(value, on, url) };
}

/** A later study or check of what a paper reported. Null for any other evidence. */
export const repeatOf = (row: Evidence) => repeatSchema.safeParse(row.details_json).data ?? null;

function repeatStudy(kind: Kind, row: Evidence): RepeatStudy[] {
  const data = repeatOf(row);
  if (!data) return [];
  const { repeat, result, shares_authors: shares } = data;
  const notice = evidenceNotice(row);
  const counts = result !== null && notice?.value !== 'retracted';
  const mark = !counts ? 'none' : result !== 'passed' ? 'problem' : shares ? 'claimant' : 'other';
  return [
    {
      by: data.by,
      title: data.title,
      url: row.url,
      data: DATA[kind][repeat],
      got: data.got ?? null,
      mark,
      result: result === null ? 'No clear result' : RESULTS[kind][repeat][result],
      notice: notice && {
        text: counts || result === null ? notice.text : `${notice.text} We do not count it.`,
        url: notice.url,
      },
      sameAuthors: shares === null ? 'Not known' : shares ? 'Yes' : 'No',
    },
  ];
}

/** What the publisher last said about a paper, such as that it was retracted. */
export function noticeOf(index: SiteIndex, claimId: string): Notice | null {
  const entry = must(index.evaluated, claimId).vector.retracted?.entries.at(-1);
  if (!entry) return null;
  return wordNotice(entry.value, entry.asserted_at, entry.source_url);
}

/** Null for a question of mathematics, which has a page of another kind. */
export function buildFinding(index: SiteIndex, problem: Problem): Finding | null {
  const paper = paperOf(index, problem);
  if (!paper) return null;
  const { kind, statement, claim } = paper;
  const { headline_rule, headline_text } = headlineOf(index, statement);
  const { vector } = must(index.evaluated, claim.id);
  const isCompared = vector.reproduced?.entries.some(({ method }) => method === 'derived');
  const wording = (index.versionsByStatement.get(statement.id) ?? []).at(-1);
  const record = index.recordVersions.get(wording?.source_record_version_id ?? '');
  const source = index.sources.get(record?.source_record_id.split(':')[0] ?? '');
  // With only a title to go by, the wording repeats what the heading says.
  const isDescribed = wording?.context_json.basis === 'description';
  return {
    words: WORDS[kind],
    paper: { by: authorsOf(index, problem) ?? 'The authors', url: claim.source_url },
    status: statusOfRule(headline_rule).slug,
    headline: headline_text,
    notice: noticeOf(index, claim.id),
    says:
      isDescribed && wording.body && source
        ? { text: wording.body, url: source.home_url, source: source.name }
        : null,
    basis: isCompared
      ? 'We compared the two numbers ourselves, and allowed for chance.'
      : 'The results are those that the source gives.',
    repeats: (index.evidenceByClaim.get(claim.id) ?? []).flatMap((row) => repeatStudy(kind, row)),
  };
}
