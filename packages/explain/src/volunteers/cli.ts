import {
  type Explanation,
  isByVolunteer,
  type VolunteerDraft,
  volunteerDraftsFileSchema,
} from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { explainState } from '../state.ts';
import { takeIn } from './take-in.ts';

export const VOLUNTEERS_USAGE = `  pnpm explain volunteers                          adds the explanations that volunteers' agents wrote and checked. Costs nothing
  pnpm explain volunteers --count                  prints how many it would add of the recent ones, and adds none`;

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

interface Wanted {
  /** Only those that passed since shortly before the newest one we have. */
  recent?: boolean;
  read?: Read;
}

/** Every draft that passed and that we do not have, also those that were held back for long. */
export async function newDrafts(
  known: readonly Explanation[],
  { recent = false, read = readOnline }: Wanted = {},
): Promise<VolunteerDraft[]> {
  const ours = known.filter(isByVolunteer);
  const newest = Math.max(OVERLAP, ...ours.map((row) => Date.parse(row.created_at)));
  const since = new Date(recent ? newest - OVERLAP : 0).toISOString();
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

export async function volunteersCommand(
  store: RecordStore,
  root: string,
  /** Print a number and nothing else, for a workflow that asks whether to publish. */
  count = false,
): Promise<void> {
  const drafts = await newDrafts(await store.read('explanations'), { recent: count });
  if (drafts.length === 0) {
    console.log(count ? '0' : 'No new explanations by volunteers.');
    return;
  }
  const data = await store.readAll();
  const { items } = await explainState.read(root);
  const busy = new Set(items.map(({ problem_id }) => problem_id));
  const added = takeIn(data, drafts, busy, count ? console.error : console.log);
  if (count) {
    console.log(String(added.length));
    return;
  }
  if (added.length > 0) await store.write('explanations', data.explanations);
  console.log(`Added ${added.length} of ${drafts.length} explanations by volunteers.`);
}
