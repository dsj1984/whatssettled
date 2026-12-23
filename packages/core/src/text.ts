/** Lower case, without accents or punctuation. Used to compare names and aliases. */
export function normalizeAlias(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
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
