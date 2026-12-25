import type { Change } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { perIndex } from './per-index.ts';
import { headlineOf } from './status.ts';

const DAY = 24 * 60 * 60 * 1000;
/** Headlines are computed at the end of the run that read the news, so little lies between. */
const RUN = 2 * DAY;
/** An older event that we only read about now is our catching up. */
const RECENT = 60 * DAY;

const startOf = (index: SiteIndex, version: string | null) =>
  index.recordVersions.get(version ?? '')?.source_record_id.split(':')[0] ?? '';

/** When we first read what each source says of claims. Before that it had no news for us. */
const firstReads = perIndex((index) => {
  const first = new Map<string, string>();
  for (const { source_record_version_id, observed_at } of index.data.assertions) {
    const source = startOf(index, source_record_version_id);
    const known = first.get(source);
    if (known === undefined || observed_at < known) first.set(source, observed_at);
  }
  return first;
});

const positionsOf = perIndex((index) => Map.groupBy(index.data.positions, (p) => p.statement_id));

/**
 * Whether something happened outside this site: a source changed its answer, somebody checked
 * or disputed a claim, or a paper came out. Most other changes are ours, such as a source we
 * read for the first time or a new name for one.
 */
export function isMovement(index: SiteIndex, change: Change): boolean {
  if (change.kind !== 'headline') return true;
  const at = Date.parse(change.at);
  const isNew = (observed: string) => {
    const before = at - Date.parse(observed);
    return before >= 0 && before <= RUN;
  };

  const positions = positionsOf(index).get(change.statement_id) ?? [];
  const changedAnswer = positions.some(
    (now) =>
      isNew(now.observed_at) &&
      positions.some(
        (old) =>
          old.source_id === now.source_id &&
          old.said_by === now.said_by &&
          old.observed_at < now.observed_at &&
          old.value !== now.value,
      ),
  );
  if (changedAnswer) return true;

  const claims = (index.claimLinksByStatement.get(change.statement_id) ?? []).flatMap(
    (link) => index.assertionsByClaim.get(link.claim_id) ?? [],
  );
  const event = claims.some(({ asserted_at, observed_at, source_record_version_id }) => {
    // A year alone does not say that it was recent.
    if (!isNew(observed_at) || !asserted_at || asserted_at.length < 10) return false;
    const first = firstReads(index).get(startOf(index, source_record_version_id)) ?? observed_at;
    return (
      Date.parse(observed_at) - Date.parse(first) > DAY &&
      Date.parse(observed_at) - Date.parse(asserted_at) <= RECENT
    );
  });
  if (event) return true;

  // H15 rests on a paper that the daily search has just found.
  const now = headlineOf(index, must(index.statements, change.statement_id));
  return now.headline_rule === 'H15' && now.headline_text === change.after_text;
}
