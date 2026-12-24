import { type Problem, problemPath } from '@whatssettled/core';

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

/**
 * Where each problem ID leads. A merged problem leads to the one that replaced
 * it, at the line that tells the reader why they are on another page.
 */
export function problemPaths(problems: readonly Problem[]): Record<string, string> {
  const byId = new Map(problems.map((problem) => [problem.id, problem]));
  return Object.fromEntries(
    problems.map((problem) => {
      const survivor = survivorOf(problem, byId);
      const note = survivor === problem ? '' : `#from-${problem.id}`;
      return [problem.id, `${problemPath(survivor)}${note}`];
    }),
  );
}
