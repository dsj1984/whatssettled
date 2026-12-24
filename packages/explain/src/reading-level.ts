const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

export function wordsOf(text: string): string[] {
  return text.match(WORD) ?? [];
}

export function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?]["”’)]?)\s+(?=\S)/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => wordsOf(sentence).length > 0);
}

/** An estimate from the spelling, which is how the grade formula is normally applied. */
export function syllables(word: string): number {
  const letters = word.toLowerCase().replace(/[^a-z]/g, '');
  if (letters.length <= 3) return 1;
  const trimmed = letters.replace(/(?:[^laeiouy]es|[^aeioutd]ed|[^l]e)$/, '').replace(/^y/, '');
  return Math.max(1, trimmed.match(/[aeiouy]{1,2}/g)?.length ?? 1);
}

/**
 * Flesch-Kincaid grade. Names and explained terms count as one syllable each,
 * because a long name does not make a sentence harder. A capital inside a
 * sentence marks a name.
 */
export function readingGrade(text: string, terms: readonly string[] = []): number {
  const known = new Set(
    terms.flatMap(wordsOf).flatMap((word) => [word.toLowerCase(), plural(word)]),
  );
  const sentences = sentencesOf(text);
  let words = 0;
  let total = 0;
  for (const sentence of sentences) {
    for (const [index, word] of wordsOf(sentence).entries()) {
      const isName = index > 0 && /^\p{Lu}/u.test(word);
      words += 1;
      total += isName || known.has(word.toLowerCase()) ? 1 : syllables(word);
    }
  }
  if (words === 0) return 0;
  return 0.39 * (words / sentences.length) + 11.8 * (total / words) - 15.59;
}

function plural(word: string): string {
  return `${word.toLowerCase()}s`;
}
