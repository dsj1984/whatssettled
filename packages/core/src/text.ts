/** Lower case, without accents or punctuation. Used to compare names and aliases. */
export function normalizeAlias(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const SMALL_WORDS = new Set('a an and as at by for from in into of on or the to with'.split(' '));

/**
 * The case of every name of a field or a part of one, such as "Law and Politics". They come
 * from several lists, each with a case of its own, so it is set here for all.
 */
export function titleCase(name: string): string {
  return name.replace(/[\p{L}\p{N}’']+/gu, (word, at: number) =>
    at > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
  );
}

export function slugify(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
  return slug === '' ? 'untitled' : slug;
}

export const SITE_ORIGIN = 'https://whatssettled.com';

/** The canonical path. The ID resolves on its own; the slug is for readers. */
export function problemPath(problem: { id: string; slug: string }): string {
  return `/p/${problem.id}-${problem.slug}`;
}

export function statementPath(problem: { id: string; slug: string }, statementId: string): string {
  return `${problemPath(problem)}#${statementId}`;
}
