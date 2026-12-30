/** Definitions often leave no other way to say them, so a short run of the same words is fine. */
const MOST_WORDS_ALIKE = 14;

/** The words without formulas, which nobody can put another way. */
function plainWords(text: string): string[] {
  const prose = text.replace(/\$\$[^$]*\$\$|\$[^$]*\$/g, ' ');
  return prose.toLowerCase().match(/\p{L}{2,}/gu) ?? [];
}

/** The first long run of words that a text shares with a source we may not copy, or null. */
export function copiedFrom(source: string, text: string): string | null {
  const size = MOST_WORDS_ALIKE + 1;
  const runs = (words: readonly string[]) =>
    words.slice(size - 1).map((_, start) => words.slice(start, start + size).join(' '));
  const known = new Set(runs(plainWords(source)));
  return runs(plainWords(text)).find((run) => known.has(run)) ?? null;
}
