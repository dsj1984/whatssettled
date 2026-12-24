import type { Dataset } from '@whatssettled/core';

type Data = Pick<Dataset, 'explanations' | 'actors'>;

function find(data: Data, id: string): Dataset['explanations'][number] {
  const row = data.explanations.find((each) => each.id === id);
  if (!row) throw new Error(`There is no explanation ${id}`);
  return row;
}

/** A named person has read this version. The page then says so. */
export function markReviewed(data: Data, id: string, reviewerId: string): void {
  const row = find(data, id);
  const reviewer = data.actors.find((actor) => actor.id === reviewerId);
  if (reviewer?.kind !== 'person') throw new Error(`${reviewerId} is not a person on record`);
  if (row.state !== 'ai_checked')
    throw new Error(`${id} is ${row.state}, so it cannot be reviewed`);
  row.state = 'human_reviewed';
  row.reviewer_id = reviewerId;
}

/**
 * Asks for a better text, for one that is right but reads badly. It stays on its
 * page, labeled out of date, until the next run replaces it.
 */
export function rewrite(data: Data, id: string): void {
  const row = find(data, id);
  if (row.state !== 'ai_checked') {
    throw new Error(`${id} is ${row.state}, so it cannot be rewritten`);
  }
  row.state = 'out_of_date';
}

/**
 * After a rewrite that came to nothing. The text that was to be replaced still
 * describes the current statements, so it loses the label again. A text whose
 * statement did change keeps it.
 */
export function keepOldText(data: Data, problemId: string, basedOn: readonly string[]): void {
  const newest = data.explanations
    .filter((row) => row.problem_id === problemId && row.language === 'en')
    .reduce<Dataset['explanations'][number] | null>(
      (best, row) => (row.version > (best?.version ?? 0) ? row : best),
      null,
    );
  if (newest?.state !== 'out_of_date') return;
  const current = new Set(basedOn);
  const same = newest.based_on_json.length === current.size;
  if (same && newest.based_on_json.every((id) => current.has(id))) newest.state = 'ai_checked';
}

/**
 * Takes a wrong text off its page. Older versions go too, or the page would
 * fall back to one of them.
 */
export function withdraw(data: Data, id: string): string[] {
  const row = find(data, id);
  const affected = data.explanations.filter(
    (each) =>
      each.problem_id === row.problem_id &&
      each.language === row.language &&
      each.version <= row.version &&
      each.state !== 'withdrawn',
  );
  for (const each of affected) each.state = 'withdrawn';
  return affected.map((each) => each.id);
}
