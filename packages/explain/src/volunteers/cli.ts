import {
  type Explanation,
  isByVolunteer,
  type VolunteerDraft,
  volunteerDraftsFileSchema,
} from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { explainState } from '../state.ts';
import { takeIn } from './take-in.ts';

export const VOLUNTEERS_USAGE = `  pnpm explain volunteers                          adds the explanations that volunteers' agents wrote and checked. Costs nothing`;

const PORTAL = 'https://my.whatssettled.com/drafts.json';
const DAY = 86_400_000;
/** What was decided while the last run was under way. What is known already is left out later. */
const OVERLAP = 3 * DAY;
const MOST_PAGES = 500;

type Read = (url: string) => Promise<unknown>;
const readOnline: Read = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
};

/** Every draft that passed since shortly before the newest one we have. */
export async function newDrafts(
  known: readonly Explanation[],
  read: Read = readOnline,
): Promise<VolunteerDraft[]> {
  const ours = known.filter(isByVolunteer);
  const newest = Math.max(OVERLAP, ...ours.map((row) => Date.parse(row.created_at)));
  const since = new Date(newest - OVERLAP).toISOString();
  const taken = new Set(ours.map((row) => `${row.problem_id} ${row.based_on_json.join(' ')}`));
  const drafts: VolunteerDraft[] = [];
  let page: number | null = 1;
  while (page !== null && page <= MOST_PAGES) {
    const file = volunteerDraftsFileSchema.parse(
      await read(`${PORTAL}?since=${since}&page=${page}`),
    );
    drafts.push(...file.drafts);
    page = file.next;
  }
  return drafts.filter(({ problem, based_on }) => !taken.has(`${problem} ${based_on.join(' ')}`));
}

export async function volunteersCommand(store: RecordStore, root: string): Promise<void> {
  const drafts = await newDrafts(await store.read('explanations'));
  if (drafts.length === 0) {
    console.log('No new explanations by volunteers.');
    return;
  }
  const data = await store.readAll();
  const { items } = await explainState.read(root);
  const busy = new Set(items.map(({ problem_id }) => problem_id));
  const added = takeIn(data, drafts, busy, console.log);
  if (added.length > 0) await store.write('explanations', data.explanations);
  console.log(`Added ${added.length} of ${drafts.length} explanations by volunteers.`);
}
