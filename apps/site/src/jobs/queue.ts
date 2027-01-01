import { type Job, LAST_PRIORITY, USUAL_PRIORITY } from '@whatssettled/core';
import { areaOf } from '../lib/areas.ts';
import type { SiteIndex } from '../lib/dataset.ts';
import type { QueueArea, QueueFile, Ring, RingJobs } from '../lib/queue.ts';

const areaOfJob = ({ fields }: Job): QueueArea => areaOf(fields[0])?.slug ?? 'any';

/** How many jobs wait, for the drawing on Progress. The jobs themselves are too many for a page. */
export function queueFile(index: SiteIndex, jobs: readonly Job[]): QueueFile {
  const rings: Ring[] = Array.from({ length: LAST_PRIORITY }, () => ({}));
  for (const job of jobs) {
    const ring = rings[(job.priority ?? USUAL_PRIORITY) - 1];
    const area = areaOfJob(job);
    if (ring) ring[area] = (ring[area] ?? 0) + 1;
  }
  // Every field, and not only those of these jobs: a test job in another one would stand out.
  const wholes = [...index.fields.values()].filter(({ id }) => !id.includes('/'));
  const areas = wholes.flatMap(({ id, name }) => {
    const area = areaOf(id)?.slug;
    return area ? [[id, { name, area }] as const] : [];
  });
  return { rings, fields: Object.fromEntries(areas) };
}

/**
 * What the dots of each ring say. These are the jobs of jobs.json and no more, in particular not
 * which ones somebody has now: a job that agents have and that is missing here is a test.
 */
export function ringJobs(jobs: readonly Job[]): RingJobs[] {
  const rings: RingJobs[] = Array.from({ length: LAST_PRIORITY }, () => ({}));
  for (const job of jobs) {
    const ring = rings[(job.priority ?? USUAL_PRIORITY) - 1];
    if (!ring) continue;
    const field = job.fields[0]?.split('/')[0] ?? null;
    const area = areaOfJob(job);
    ring[area] ??= [];
    ring[area].push([job.kind, job.problem, job.question ?? job.title, field]);
  }
  return rings;
}
