import { problemPath } from '@whatssettled/core';
import { z } from 'zod';
import { must, type SiteIndex } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { inlineToText } from './text.ts';

/**
 * How long answers took: from the day a question was asked, or a drug was approved early,
 * to the day it was answered. Only three sources give both ends.
 */
export type Outcome = 'answered' | 'withdrawn' | 'waiting';

export interface Wait {
  title: string;
  path: string;
  subject: string;
  /** Years, with the part of the year where the source gives a day. */
  from: number;
  /** For a question that waits, the day of the data. */
  to: number;
  outcome: Outcome;
  /** The planned end of the required trials has passed. */
  overdue: boolean;
}

type Dated = Pick<Wait, 'from' | 'to' | 'outcome'> & Partial<Wait>;

function yearOf(date: string): number {
  const start = Date.UTC(Number(date.slice(0, 4)), 0);
  const next = Date.UTC(Number(date.slice(0, 4)) + 1, 0);
  return Number(date.slice(0, 4)) + (Date.parse(date.slice(0, 10)) - start) / (next - start);
}

const notebook = z.object({ posed_in: z.int().nullable(), solution: z.string().nullable() });
const puzzle = z.object({ years: z.string().nullable() });
const approval = z.object({
  drug: z.string(),
  approved_on: z.iso.date(),
  decided_on: z.iso.date().nullable(),
  trials_due: z.iso.date().nullable(),
});

const SOLVED_IN = /\b(\d{4})$/;
/** "1968–2001". Decades, such as "1960s–2005", do not give a number of years. */
const YEARS = /^(\d{4})–(\d{4})$/;

const DECIDED: Readonly<Record<string, Outcome>> = {
  approved_early: 'waiting',
  benefit_verified: 'answered',
  approval_withdrawn: 'withdrawn',
};

interface Group {
  source: string;
  subject: string;
  read: (fields: unknown, value: string, asOf: string) => Dated | null;
}

const GROUPS: readonly Group[] = [
  {
    source: 'solved-physics',
    subject: 'Physics',
    read(fields) {
      const [, from, to] = YEARS.exec(puzzle.parse(fields).years ?? '') ?? [];
      return from && to ? { from: Number(from), to: Number(to), outcome: 'answered' } : null;
    },
  },
  {
    source: 'kourovka',
    subject: 'Group theory',
    read(fields) {
      const { posed_in, solution } = notebook.parse(fields);
      const to = Number(SOLVED_IN.exec(solution ?? '')?.[1]);
      // Some answers were in print before the question was.
      return posed_in && to >= posed_in ? { from: posed_in, to, outcome: 'answered' } : null;
    },
  },
  {
    source: 'fda-early-approvals',
    subject: 'Medicine',
    read(fields, value, asOf) {
      const { drug, approved_on, decided_on, trials_due } = approval.parse(fields);
      const outcome = DECIDED[value];
      const end = outcome === 'waiting' ? asOf : decided_on;
      if (!outcome || !end) return null;
      return {
        title: drug,
        from: yearOf(approved_on),
        to: yearOf(end),
        outcome,
        overdue: outcome === 'waiting' && trials_due !== null && trials_due < asOf.slice(0, 10),
      };
    },
  },
];

/** To the nearest year, so that 2003 to 2021 does not read as 17. */
export const yearsOf = ({ from, to }: Pick<Wait, 'from' | 'to'>) => Math.round(to - from);

const longestFirst = (a: Wait, b: Wait) =>
  b.to - b.from - (a.to - a.from) || a.title.localeCompare(b.title, 'en', { numeric: true });

/** Every wait with both ends on record, by subject, longest first. */
export const waitsBySubject = perIndex((index): Map<string, Wait[]> => {
  const waits = new Map<string, Wait[]>(GROUPS.map(({ subject }) => [subject, []]));
  const groups = new Map(GROUPS.map((group) => [group.source, group]));
  for (const [statementId, positions] of index.positionsByStatement) {
    const statement = must(index.statements, statementId);
    const problem = must(index.problems, statement.problem_id);
    if (statement.lifecycle !== 'active' || problem.lifecycle !== 'active') continue;
    for (const position of positions) {
      const group = groups.get(position.source_id);
      const version = index.recordVersions.get(position.source_record_version_id ?? '');
      if (!group || !version) continue;
      const dated = group.read(version.fields_json, position.value, index.asOf);
      if (!dated) continue;
      waits.get(group.subject)?.push({
        title: inlineToText(problem.title),
        path: problemPath(problem),
        subject: group.subject,
        overdue: false,
        ...dated,
      });
    }
  }
  for (const list of waits.values()) list.sort(longestFirst);
  return waits;
});

const oldestFirst = (a: Wait, b: Wait) => a.from - b.from;

/** The longest wait of each subject that got its answer, so that nobody has to choose them. */
export function longestWaits(index: SiteIndex): Wait[] {
  return [...waitsBySubject(index).values()]
    .flatMap((waits) => waits.find(({ outcome }) => outcome === 'answered') ?? [])
    .sort(oldestFirst);
}

/** The number that half of the waits stay under. */
export function middleWait(waits: readonly Wait[]): number {
  const sorted = waits.map(({ from, to }) => to - from).sort((a, b) => a - b);
  const half = sorted.length / 2;
  const low = sorted[Math.ceil(half) - 1] ?? 0;
  return (low + (sorted[Math.floor(half)] ?? low)) / 2;
}

/** How many waits lasted each number of years, from 0 to the longest. */
export function countByYears(waits: readonly Wait[]): number[] {
  const counts = Array.from({ length: Math.max(-1, ...waits.map(yearsOf)) + 1 }, () => 0);
  for (const wait of waits) counts[yearsOf(wait)] = (counts[yearsOf(wait)] ?? 0) + 1;
  return counts;
}
