import { normalizeAlias } from './text.ts';

/** They say what kind of thing a name stands for, and no more. */
const KINDS = new Set(['conjecture', 'problem', 'question', 'hypothesis', 'theorem', 'the', 'of']);

/** "Legendre's conjecture" and "Legendre conjecture" are one name, and so are plurals. */
const wordsOf = (name: string) =>
  normalizeAlias(name.replace(/['’]s\b/g, ''))
    .split(' ')
    .map((word) => word.replace(/(?<=\w{3})s$/, ''))
    .filter((word) => word && !KINDS.has(word));

/** The part named like the page. Null when none is, or several are. */
export function namesake<T extends { label: string }>(
  title: string,
  parts: readonly T[],
): T | null {
  const inTitle = wordsOf(title);
  const named = parts.filter(({ label }) => {
    let from = 0;
    return wordsOf(label).every((word) => {
      from = inTitle.indexOf(word, from) + 1;
      return from > 0;
    });
  });
  const [part] = named;
  // The rest of a title often says more, but it opens with the name. "Conjecture 1" has none.
  return part && named.length === 1 && wordsOf(part.label)[0] === inTitle[0] ? part : null;
}
