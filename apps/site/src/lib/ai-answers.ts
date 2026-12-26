import { problemPath } from '@whatssettled/core';
import { z } from 'zod';
import { must } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { isSettledProblem } from './settled-share.ts';
import { leadStatements } from './status.ts';
import { inlineToText } from './text.ts';
import type { Wait } from './waits.ts';

/**
 * Questions that AI helped answer, by month and by who checked them. One list records this,
 * VibeMathed, and only for mathematics.
 */
const LIST = 'vibemathed';
/** The list of problems that says for all of its entries since when they count as settled. */
const COMPARED = 'erdos-db';

/** Who checked an answer. All are somebody other than its authors. */
export const CHECKERS = [
  {
    word: 'lean-verified',
    name: 'A computer',
    says: 'Proof checked by a computer in Lean, and the wording of the question by a reader',
  },
  {
    word: 'site-confirmed',
    name: 'VibeMathed',
    says: 'Checked by the people who keep VibeMathed',
  },
  { word: 'expert-verified', name: 'An expert', says: 'Checked by a named expert' },
] as const;
type Checked = (typeof CHECKERS)[number]['word'];

const answerFields = z.object({
  asked_in: z.int().nullable(),
  checked: z.enum(CHECKERS.map(({ word }) => word)),
  group: z.string(),
  model: z.string().nullable(),
  /** A day, or only a month or a year. */
  settled_on: z.string().nullable(),
});
const claimFields = z.object({ claimed_on: z.string().nullable() });

export interface AiAnswer {
  title: string;
  path: string;
  /** The branch of mathematics, in the words of the list. */
  branch: string;
  model: string | null;
  checked: Checked;
  on: string | null;
  askedIn: number | null;
}

export interface MonthCount {
  /** Such as "2026-07". */
  month: string;
  count: number;
  /** The part of it with a checked answer that AI helped find, where the bar shows both. */
  part?: number;
}

const monthOf = (date: string | null) => (date && date.length >= 7 ? date.slice(0, 7) : null);

/** Every month from the first to the last, so that an empty one shows as a gap. */
export function monthsBetween(first: string, last: string): string[] {
  const at = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  return Array.from({ length: Math.max(0, at(last) - at(first) + 1) }, (_, i) => {
    const n = at(first) + i;
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
  });
}

export const aiAnswers = perIndex((index) => {
  const answers: AiAnswer[] = [];
  let contested = 0;
  const compared: { month: string; withAi: boolean }[] = [];

  for (const [id, positions] of index.positionsByStatement) {
    const statement = must(index.statements, id);
    const problem = must(index.problems, statement.problem_id);
    if (statement.lifecycle !== 'active' || problem.lifecycle !== 'active') continue;
    const said = positions.find(({ source_id }) => source_id === LIST);
    const inOther = positions.find(({ source_id }) => source_id === COMPARED);
    if (!said && !inOther) continue;
    // The page has to show the whole question as settled. Otherwise an answer to a related
    // question would stand here under the name of a famous one, such as the Riemann hypothesis.
    const isSettled =
      isSettledProblem(index, problem) &&
      leadStatements(index, problem.id).some((lead) => lead.id === id);
    if (said && !isSettled) contested += 1;
    if (!isSettled) continue;
    const month = monthOf(inOther?.asserted_at ?? null);
    if (month) compared.push({ month, withAi: said !== undefined });
    const version = index.recordVersions.get(said?.source_record_version_id ?? '');
    if (!version) continue;
    const fields = answerFields.parse(version.fields_json);
    answers.push({
      title: inlineToText(problem.title),
      path: problemPath(problem),
      branch: fields.group,
      model: fields.model,
      checked: fields.checked,
      on: fields.settled_on,
      askedIn: fields.asked_in,
    });
  }
  answers.sort(
    (a, b) =>
      (b.on ?? '').localeCompare(a.on ?? '') ||
      a.title.localeCompare(b.title, 'en', { numeric: true }),
  );

  const present = new Set(
    index.data.source_records
      .filter(({ source_id, gone_at }) => source_id === LIST && gone_at === null)
      .map(({ id }) => id),
  );
  /** By record, because a record can have several versions. The newest comes last. */
  const claims = new Map<string, string | null>();
  for (const version of index.data.source_record_versions.toSorted((a, b) =>
    a.observed_at.localeCompare(b.observed_at),
  )) {
    if (!present.has(version.source_record_id)) continue;
    const claim = claimFields.safeParse(version.fields_json);
    if (claim.success) claims.set(version.source_record_id, claim.data.claimed_on);
  }

  const dated = answers.flatMap(({ on }) => monthOf(on) ?? []);
  const first = dated.toSorted()[0] ?? null;
  const months = first ? monthsBetween(first, index.asOf.slice(0, 7)) : [];
  const countIn = (dates: readonly (string | null)[]): MonthCount[] =>
    months.map((month) => ({ month, count: dates.filter((date) => date === month).length }));
  const since = compared.filter(({ month }) => first !== null && month >= first);

  return {
    /** Newest first. */
    answers,
    /** Checked answers to questions that our pages do not show as settled. */
    contested,
    /** The month of the first answer. */
    first,
    byMonth: countIn(dated),
    /** How many answers have only a year. */
    withoutMonth: answers.length - dated.length,
    unchecked: claims.size,
    uncheckedByMonth: countIn([...claims.values()].map(monthOf)),
    byBranch: [...Map.groupBy(answers, ({ branch }) => branch)]
      .map(([branch, list]) => ({
        branch,
        count: list.length,
        checked: CHECKERS.map(({ word }) => list.filter(({ checked }) => checked === word).length),
      }))
      .sort((a, b) => b.count - a.count || a.branch.localeCompare(b.branch)),
    /** The Erdős problems settled since the first answer, with and without AI. */
    compared: {
      count: since.length,
      withAi: since.filter(({ withAi }) => withAi).length,
      byMonth: months.map((month) => {
        const those = since.filter((each) => each.month === month);
        return { month, count: those.length, part: those.filter(({ withAi }) => withAi).length };
      }),
    },
  };
});

/** How long the questions had waited, for the answers with both years. */
export function waitsOf(answers: readonly AiAnswer[]): Wait[] {
  return answers.flatMap(({ title, path, branch, askedIn, on }) =>
    askedIn !== null && on
      ? [{ title, path, subject: branch, from: askedIn, to: Number(on.slice(0, 4)) }]
      : [],
  );
}

/** "October 2025", also for a date that has a day. A date with only a year stays a year. */
export function monthName(date: string): string {
  if (date.length < 7) return date;
  return new Date(`${date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
