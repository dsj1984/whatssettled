import type { Problem, Statement } from '@whatssettled/core';

/** What readers see instead of the name that code gives a part. */
export type PlainParts = ReadonlyMap<string, string>;

/**
 * The plain sentence for a part, up to where it starts to compare the part with others.
 * Null when its name says enough: a person chose it, it is the name of the page, or we
 * have no sentence.
 */
export function plainName(
  problem: Problem,
  part: Statement,
  main: Statement | null,
  plain: PlainParts,
): string | null {
  if (problem.featured_rank !== null || part.id === main?.id) return null;
  const sentence = plain.get(part.id);
  // A semicolon inside a formula does not end anything.
  return sentence?.replace(/^((?:\$[^$]*\$|[^$;])*);.*$/s, '$1.') ?? null;
}
