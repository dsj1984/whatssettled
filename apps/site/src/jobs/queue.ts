import { type Job, LAST_PRIORITY, USUAL_PRIORITY } from '@whatssettled/core';
import { areaOf } from '../lib/areas.ts';
import type { SiteIndex } from '../lib/dataset.ts';
import type { QueueArea, QueueFile, Ring } from '../lib/queue.ts';

/** How many jobs wait, for the drawing on Progress. The jobs themselves are too many for a page. */
export function queueFile(index: SiteIndex, jobs: readonly Job[]): QueueFile {
  const rings: Ring[] = Array.from({ length: LAST_PRIORITY }, () => ({}));
  for (const { priority = USUAL_PRIORITY, fields } of jobs) {
    const ring = rings[priority - 1];
    const area: QueueArea = areaOf(fields[0])?.slug ?? 'any';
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
