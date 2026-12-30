import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import type { JobsOverview } from '@whatssettled/core/volunteers';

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
