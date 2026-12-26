import { type JsonObject, problemPath, type SourceRecordVersion } from '@whatssettled/core';
import { z } from 'zod';
import { must } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { isSettledProblem } from './settled-share.ts';
import { leadStatements } from './status.ts';
import { inlineToText } from './text.ts';
import type { Wait } from './waits.ts';

/**
 * Questions that AI is said to have helped answer, by month and by who checked them. One list
 * records this problem by problem, VibeMathed, and only for mathematics.
 */
const LIST = 'vibemathed';
/** OpenAI's bulk release, which VibeMathed takes in problem by problem. */
const RELEASE = 'openai-math';
/** Agents send this list Lean proofs, mostly of small conjectures that nobody wrote about. */
const AGENTS = 'left-to-solve';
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
/** Every claim of a whole answer has these, whether it settles anything here or not. */
const claimFields = z
  .object({
    /** Missing from the first claims we saved, which nobody else had checked. */
    checked: z.string().default('unreviewed'),
    claimed_on: z.string().nullish(),
    settled_on: z.string().nullish(),
    group: z.string(),
    release: z.string().nullish(),
  })
  .transform(({ claimed_on, settled_on, ...rest }) => ({
    ...rest,
    on: claimed_on ?? settled_on ?? null,
  }));
type Claim = z.output<typeof claimFields>;

const agentFields = z.object({ collection: z.string(), kind: z.string(), solved: z.boolean() });
const paperFields = z.object({ manuscripts: z.array(z.unknown()) });

const isCheckedByOthers = ({ checked }: Claim) => CHECKERS.some(({ word }) => word === checked);
/** A computer has passed the proof. For "lean-checked", nobody else has read what it proves. */
const isCheckedByComputer = ({ checked }: Claim) =>
  checked === 'lean-verified' || checked === 'lean-checked';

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
  /** How many of them are in the dark part of the bar. All, if missing. */
  part?: number;
  /** How many are in the middle part. */
  middle?: number;
}

const monthOf = (date: string | null) => (date && date.length >= 7 ? date.slice(0, 7) : null);

/** Every month from the first to the last, so that an empty one shows as a gap. */
export function monthsBetween(first: string, last: string): string[] {
  if (!first) return [];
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

  /** The newest version of each record of a source that is still there. */
  const recordsOf = (source: string): JsonObject[] => {
    const present = new Set(
      index.data.source_records
        .filter(({ source_id, gone_at }) => source_id === source && gone_at === null)
        .map(({ id }) => id),
    );
    const newest = new Map<string, SourceRecordVersion>();
    for (const version of index.data.source_record_versions) {
      if (!present.has(version.source_record_id)) continue;
      const known = newest.get(version.source_record_id);
      if (!known || known.observed_at <= version.observed_at) {
        newest.set(version.source_record_id, version);
      }
    }
    return [...newest.values()].map(({ fields_json }) => fields_json);
  };
  const claims = recordsOf(LIST).map((fields) => claimFields.parse(fields));
  const byOthers = claims.filter(isCheckedByOthers);
  const onlyByComputer = claims.filter(
    (claim) => isCheckedByComputer(claim) && !isCheckedByOthers(claim),
  );
  // A withdrawn topic has no papers.
  const papers = recordsOf(RELEASE).flatMap(
    (fields) => paperFields.safeParse(fields).data?.manuscripts.length ?? [],
  );
  // Problems of Erdős are on both lists, and count in the first.
  const byAgents = recordsOf(AGENTS)
    .flatMap((fields) => agentFields.safeParse(fields).data ?? [])
    .filter(
      ({ kind, solved, collection }) =>
        kind === 'open' && solved && !collection.startsWith('Erdős Problems'),
    );

  const monthsOf = (some: readonly { on: string | null }[]) =>
    some.flatMap(({ on }) => monthOf(on) ?? []);
  const dated = monthsOf(claims);
  const first = dated.toSorted()[0] ?? null;
  const months = first ? monthsBetween(first, index.asOf.slice(0, 7)) : [];
  const countIn = (some: readonly Claim[]) => {
    const counts = Map.groupBy(monthsOf(some), (month) => month);
    return (month: string) => counts.get(month)?.length ?? 0;
  };
  const [all, dark, middle] = [claims, byOthers, onlyByComputer].map(countIn);
  // The database was made in August 2025, so what it marked then was mostly settled earlier.
  const firstChecked = monthsOf(answers).toSorted()[0] ?? null;
  const since = compared.filter(({ month }) => firstChecked !== null && month >= firstChecked);

  return {
    /** Newest first. */
    answers,
    /** Checked answers to questions that our pages do not show as settled. */
    contested,
    claims: {
      count: claims.length,
      byComputer: claims.filter(isCheckedByComputer).length,
      byOthers: byOthers.length,
      /** How many nobody has checked, by computer or otherwise. */
      unchecked: claims.length - byOthers.length - onlyByComputer.length,
      /** The month of the first one. */
      first,
      byMonth: months.map(
        (month): MonthCount => ({
          month,
          count: all?.(month) ?? 0,
          part: dark?.(month) ?? 0,
          middle: middle?.(month) ?? 0,
        }),
      ),
      /** How many have only a year. */
      withoutMonth: claims.length - dated.length,
      byBranch: [...Map.groupBy(claims, ({ group }) => group)]
        .map(([branch, list]) => ({
          branch,
          count: list.length,
          byComputer: list.filter(isCheckedByComputer).length,
          byOthers: list.filter(isCheckedByOthers).length,
        }))
        .sort((a, b) => b.count - a.count || a.branch.localeCompare(b.branch)),
    },
    /** The bulk release of OpenAI: its papers and topics, and the claims that came with it. */
    release: {
      papers: papers.reduce((sum, n) => sum + n, 0),
      topics: papers.length,
      claims: claims.filter(({ release }) => release?.startsWith(RELEASE)).length,
    },
    /** What agents solved on Left to Solve, which counts apart. */
    agents: {
      count: byAgents.length,
      sequences: byAgents.filter(({ collection }) => collection.startsWith('OEIS')).length,
    },
    /** The Erdős problems settled since the first answer, with and without AI. */
    compared: {
      first: firstChecked,
      count: since.length,
      withAi: since.filter(({ withAi }) => withAi).length,
      byMonth: monthsBetween(firstChecked ?? '', index.asOf.slice(0, 7)).map((month) => {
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
