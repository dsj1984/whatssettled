import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import type { JobsAt, JobsOverview } from '@whatssettled/core/volunteers';

export interface DayRow {
  date: string;
  answers: number;
  done: number;
  /** Not known for the days before we kept it. */
  left: number | null;
}

/** One line for each day on which something is known, the newest first. For one kind, or all. */
export function daysOf({ days, left }: JobsOverview, kind?: string): DayRow[] {
  const fits = (one: JobKind) => !kind || one === kind;
  const dates = new Set([...days.map(({ date }) => date), ...Object.keys(left)]);
  return [...dates]
    .sort()
    .reverse()
    .map((date) => {
      const own = days.filter((day) => day.date === date && fits(day.kind));
      const at = left[date];
      return {
        date,
        answers: own.reduce((sum, { answers }) => sum + answers, 0),
        done: own.reduce((sum, { done }) => sum + done, 0),
        left: at ? JOB_KINDS.filter(fits).reduce((sum, each) => sum + (at[each] ?? 0), 0) : null,
      };
    });
}

export interface Point {
  at: number;
  open: number;
  done: number;
}

/** From the log of the Monitor workflow, before the portal kept any count. All kinds together. */
const EARLIER: readonly Point[] = [
  { at: Date.UTC(2026, 11, 29, 6, 48), open: 5386, done: 0 },
  { at: Date.UTC(2026, 11, 29, 12, 45), open: 4684, done: 0 },
  { at: Date.UTC(2026, 11, 30, 12, 44), open: 4668, done: 0 },
  { at: Date.UTC(2026, 11, 30, 18, 44), open: 8607, done: 0 },
];
const DAY = 86_400_000;

/** How many jobs were open and done over time, the newest last. For one kind, or all. */
export function pointsOf(overview: JobsOverview, kind: string, now: number): Point[] {
  const sum = (of: JobsAt['open']) =>
    JOB_KINDS.reduce((n, each) => n + (!kind || each === kind ? (of[each] ?? 0) : 0), 0);
  const counted = overview.counts.map(({ at, open, done }) => ({
    at,
    open: sum(open),
    done: sum(done),
  }));
  // Until then there is one count for each day, from its end.
  const until = Math.min(now, counted[0]?.at ?? now);
  let done = 0;
  const daily = daysOf(overview, kind)
    .reverse()
    .flatMap(({ date, left, done: more }) => {
      done += more;
      const at = Date.parse(date) + DAY;
      return left === null || at >= until ? [] : [{ at, open: left, done }];
    });
  const kinds = overview.kinds.filter((each) => !kind || each.kind === kind);
  return [
    ...(kind ? [] : EARLIER),
    ...daily,
    ...counted,
    {
      at: now,
      open: kinds.reduce((n, { left }) => n + left, 0),
      done: kinds.reduce((n, each) => n + each.done, 0),
    },
  ];
}
