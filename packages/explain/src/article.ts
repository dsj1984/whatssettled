import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { articleText } from './article-text.ts';
import { ReferenceUnavailable, wikipediaAddress, wikipediaTitle } from './references.ts';

export interface ArticleReader {
  /** The text of a Wikipedia article, or null when there is none to read. Never stored. */
  readArticle(url: string): Promise<string | null>;
}

const INTRO_CHARS = 5_000;
const PASSAGE_CHARS = 2_500;

/** How an article opens, and where it first names the thing after that. */
export function articleExcerpt(text: string, name: string): string {
  const intro = text.slice(0, INTRO_CHARS);
  const plain = name.replace(/ \([^)]*\)$/, '').toLowerCase();
  if (text.length <= INTRO_CHARS || intro.toLowerCase().includes(plain)) return intro;
  const at = text.toLowerCase().indexOf(plain, INTRO_CHARS);
  if (at === -1) return intro;
  return `${intro}\n[…]\n${text.slice(Math.max(INTRO_CHARS, at - 300), at + PASSAGE_CHARS)}`;
}

/** Reads the pages themselves, because Wikipedia's robots.txt closes its API to programs. */
export function createArticleReader(http: HttpClient): ArticleReader {
  return {
    async readArticle(url) {
      const title = wikipediaTitle(url);
      if (!title) return null;
      const address = wikipediaAddress(title);
      try {
        return articleText((await http.get(address)).body);
      } catch (cause) {
        if (cause instanceof HttpError && (cause.status === 404 || cause.status === 410)) {
          return null;
        }
        throw new ReferenceUnavailable(`Could not read ${address}`, { cause });
      }
    },
  };
}
