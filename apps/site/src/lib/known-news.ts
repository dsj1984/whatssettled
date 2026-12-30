import type { SiteIndex } from './dataset.ts';

/** The day of the newest result that the page of a question already tells of. */
export function newestKnown(index: SiteIndex, problemId: string): string | null {
  const claimed = (index.statementsByProblem.get(problemId) ?? [])
    .flatMap(({ id }) => index.claimLinksByStatement.get(id) ?? [])
    .flatMap(({ claim_id }) => index.assertionsByClaim.get(claim_id) ?? [])
    .flatMap(({ asserted_at }) => asserted_at?.slice(0, 10) ?? []);
  const told = index.newsByProblem.get(problemId)?.dated.slice(0, 10);
  const whole = [...claimed, ...(told ? [told] : [])].filter((day) => day.length === 10);
  return whole.toSorted().at(-1) ?? null;
}
