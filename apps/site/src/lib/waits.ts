import { problemPath } from '@whatssettled/core';
import { z } from 'zod';
import { must } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { inlineToText } from './text.ts';

/** How long answers took, from the year a question was asked. Only two sources give both ends. */
export interface Wait {
  title: string;
  path: string;
  subject: string;
  from: number;
  to: number;
}

const notebook = z.object({ posed_in: z.int().nullable(), solution: z.string().nullable() });
const puzzle = z.object({ years: z.string().nullable() });

const SOLVED_IN = /\b(\d{4})$/;
/** "1968–2001". Decades, such as "1960s–2005", do not give a number of years. */
const YEARS = /^(\d{4})–(\d{4})$/;

interface Group {
  source: string;
  subject: string;
  read: (fields: unknown) => Pick<Wait, 'from' | 'to'> | null;
}

const GROUPS: readonly Group[] = [
  {
    source: 'solved-physics',
    subject: 'Physics',
    read(fields) {
      const [, from, to] = YEARS.exec(puzzle.parse(fields).years ?? '') ?? [];
      return from && to ? { from: Number(from), to: Number(to) } : null;
    },
  },
  {
    source: 'kourovka',
    subject: 'Group theory',
    read(fields) {
      const { posed_in, solution } = notebook.parse(fields);
      const to = Number(SOLVED_IN.exec(solution ?? '')?.[1]);
      // Some answers were in print before the question was.
      return posed_in && to >= posed_in ? { from: posed_in, to } : null;
    },
  },
];

export const yearsOf = ({ from, to }: Pick<Wait, 'from' | 'to'>) => to - from;

export const longestFirst = (a: Wait, b: Wait) =>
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
      const dated = group.read(version.fields_json);
      if (!dated) continue;
      waits.get(group.subject)?.push({
        title: inlineToText(problem.title),
        path: problemPath(problem),
        subject: group.subject,
        ...dated,
      });
    }
  }
  for (const list of waits.values()) list.sort(longestFirst);
  return waits;
});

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
