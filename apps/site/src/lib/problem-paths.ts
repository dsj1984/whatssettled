import { type Problem, problemPath } from '@whatssettled/core';

/** Where each problem ID leads. A merged problem leads to the one that replaced it. */
export function problemPaths(problems: readonly Problem[]): Record<string, string> {
  const byId = new Map(problems.map((problem) => [problem.id, problem]));
  const survivor = (problem: Problem): Problem => {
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
  };
  return Object.fromEntries(
    problems.map((problem) => [problem.id, problemPath(survivor(problem))]),
  );
}
