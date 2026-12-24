const asciiFold = (text: string) => text.normalize('NFKD').toLowerCase();

export interface AnimalName {
  /** The last word of the name, such as `camelopardalis`. */
  readonly epithet: string;
  /** Who gave the name, as the list writes it. Brackets around it are ignored. */
  readonly author: string;
  readonly year: string;
  readonly family: string;
}

/** Latin endings follow the gender of the genus, so they change when a species is moved. */
const ENDING = /(?:us|a|um|is|e|ii|i|er|ra|rum)$/;

const letters = (text: string) => asciiFold(text).replace(/[^a-z]/g, '');

/** "D. J. Kitchener in D. J. Kitchener & Maryanto" gives `kitchener`. */
function firstFamilyName(author: string): string {
  const words = author.split(/\s+/).filter(Boolean).join(' ');
  const [first = ''] = words.split(/,|&| and | et al| in /);
  return letters(first.trim().split(' ').at(-1) ?? '');
}

/**
 * What two lists of animals have in common for one animal, whatever genus or rank each
 * gives it. By the rules of zoological naming, the last word, the author and the year of
 * a name never change. The family tells apart the few names that share all three.
 * Null when a part is missing.
 */
export function animalNameKey({ epithet, author, year, family }: AnimalName): string | null {
  const parts = [letters(family), letters(epithet).replace(ENDING, ''), firstFamilyName(author)];
  return parts.every((part) => part !== '') && /^\d{4}$/.test(year)
    ? [...parts, year].join('-')
    : null;
}
