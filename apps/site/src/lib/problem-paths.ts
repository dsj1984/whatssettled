import type { Problem } from '@whatssettled/core';

/** The problem that a chain of merges ends at. A problem that was not merged ends at itself. */
export function survivorOf(problem: Problem, byId: ReadonlyMap<string, Problem>): Problem {
  const seen = new Set<string>();
  let current = problem;
  while (current.lifecycle === 'merged') {
    if (seen.has(current.id)) throw new Error(`${problem.id} was merged into itself`);
    seen.add(current.id);
    const next = byId.get(current.successor_id ?? '');
    if (!next) throw new Error(`${current.id} is merged but names no successor`);
    current = next;
  }
  return current;
}
