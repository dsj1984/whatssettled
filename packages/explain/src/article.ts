import { decodeEntities, type HttpClient, HttpError, stripTags } from '@whatssettled/adapter-kit';
import { ReferenceUnavailable, wikipediaTitle } from './references.ts';

export interface ArticleReader {
  /** The text of a Wikipedia article, or null when there is none to read. Never stored. */
  readArticle(url: string): Promise<string | null>;
}

/** The formula of a `<math>` element, from the attribute that keeps what the editor wrote. */
function texOf(attribute: string): string | null {
  try {
    const { body } = JSON.parse(decodeEntities(attribute));
    return typeof body?.extsrc === 'string' ? body.extsrc : null;
  } catch {
    return null;
  }
}

/** Style sheets stand in the middle of paragraphs, and their rules are not prose. */
function withoutStyles(html: string): string {
  const [first = '', ...rest] = html.split('<style');
  return first + rest.map((part) => part.slice(part.indexOf('</style>') + 8)).join('');
}

/** The paragraphs, headings and lists of an article, with its formulas in LaTeX. */
export function articleText(html: string): string | null {
  if (/dmbox-disambig|id="disambigbox"/.test(html)) return null;
  const body = withoutStyles(html)
    // First, because the values of this attribute hold tags.
    .replace(/ data-mw='([^']*)'/g, (_, value: string) => {
      const tex = texOf(value);
      return tex === null ? '' : ` data-tex="${encodeURIComponent(tex)}"`;
    })
    .replace(/<math\b([^>]*)>.*?<\/math>/gs, (whole, attributes: string) => {
      const tex = /data-tex="([^"]*)"/.exec(attributes)?.[1];
      return tex ? `$${decodeURIComponent(tex).replace(/[<>&]/g, escaped)}$` : whole;
    })
    .replace(/<sup\b[^>]*\breference\b[^>]*>.*?<\/sup>/gs, '')
    .replace(/<(su[bp])\b[^>]*>(.*?)<\/\1>/gs, (_, tag, inner) => {
      return `${tag === 'sup' ? '^' : '_'}{${inner}}`;
    });
  // Boxes at the side come before the first paragraph, and notes and links at the end.
  const start = body.search(/<p\b/);
  if (start === -1) return null;
  const rest = body.slice(start);
  const end = rest.search(/<h2 id="(?:See_also|Notes|References|Footnotes|Further_reading)"/);
  const blocks = (end === -1 ? rest : rest.slice(0, end)).matchAll(
    /<(p|h[23]|li|dd|blockquote)\b[^>]*>(.*?)<\/\1>/gs,
  );
  const text = [...blocks]
    .map(([, tag = '', inner = '']) => {
      const line = decodeEntities(stripTags(inner)).replace(/\s+/g, ' ').trim();
      return line && tag.startsWith('h') ? `# ${line}` : line;
    })
    .filter(Boolean)
    .join('\n');
  return text || null;
}

function escaped(character: string): string {
  return { '<': '&lt;', '>': '&gt;' }[character] ?? '&amp;';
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
      const address = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`;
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
