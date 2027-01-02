import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { articleText } from './article-text.ts';

/** A text the model may read and cite. Only its address and hash are ever stored. */
export interface Reference {
  readonly origin: 'wikipedia' | 'arxiv';
  readonly title: string;
  readonly url: string;
  /** Which edition was read, so that it can be found again. */
  readonly revision: string;
  readonly text: string;
}

/** The source did not answer. Worth another try later, unlike a page that does not exist. */
export class ReferenceUnavailable extends Error {
  override readonly name = 'ReferenceUnavailable';
}

export interface ReferenceReader {
  /** Null when we cannot read links of this kind, or nothing is there. */
  read(url: string): Promise<Reference | null>;
  /** The file behind a GitHub link, at a commit. Null when it is gone. */
  readSourceFile(url: string, commit: string | null): Promise<string | null>;
}

const dataciteReply = z.object({
  data: z.object({
    attributes: z.object({
      titles: z.array(z.object({ title: z.string() })),
      descriptions: z.array(z.object({ description: z.string(), descriptionType: z.string() })),
      version: z.string().nullish(),
    }),
  }),
});

function decoded(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

/** The article a link names, or null for other sites and for lists of problems. */
export function wikipediaTitle(link: string): string | null {
  const url = URL.parse(link);
  if (url?.hostname !== 'en.wikipedia.org' && url?.hostname !== 'wikipedia.org') return null;
  let title = /^\/wiki\/(.+)$/.exec(url.pathname)?.[1];
  if (!title) return null;
  title = decoded(title)?.replaceAll('_', ' ');
  if (!title) return null;
  if (/^(?:List of|Category:|Talk:|User:|File:)/i.test(title)) return null;
  // Links copied out of Markdown often lose a closing bracket.
  return title.includes('(') && !title.includes(')') ? `${title})` : title;
}

/** The page itself, because Wikipedia's robots.txt closes its API to programs. */
export function wikipediaAddress(title: string): string {
  const path = encodeURIComponent(title.replaceAll(' ', '_')).replaceAll('%2C', ',');
  return `https://en.wikipedia.org/wiki/${path}`;
}

const OPENING_CHARS = 3_000;

/**
 * The opening of an article and the section that a link names. A long article is cut, and
 * the section about the question can stand far down.
 */
function fromSection(text: string, link: string): string {
  const name = decoded(URL.parse(link)?.hash.slice(1) ?? '')?.replaceAll('_', ' ');
  const at = name ? text.indexOf(`\n# ${name}\n`) : -1;
  return at <= OPENING_CHARS ? text : `${text.slice(0, OPENING_CHARS)}\n[…]${text.slice(at)}`;
}

export function arxivId(link: string): string | null {
  const url = URL.parse(link);
  if (url?.hostname !== 'arxiv.org' && url?.hostname !== 'www.arxiv.org') return null;
  return (
    /^\/(?:abs|pdf|html)\/((?:[a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?)/.exec(
      url.pathname,
    )?.[1] ?? null
  );
}

export function isReadable(link: string): boolean {
  return wikipediaTitle(link) !== null || arxivId(link) !== null;
}

function oneLine(text = ''): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function createReferenceReader(http: HttpClient): ReferenceReader {
  async function get(url: string): Promise<string | null> {
    try {
      return (await http.get(url)).body;
    } catch (cause) {
      if (cause instanceof HttpError && (cause.status === 404 || cause.status === 410)) return null;
      throw new ReferenceUnavailable(`Could not read ${url}`, { cause });
    }
  }

  async function readWikipedia(title: string, link: string): Promise<Reference | null> {
    const html = await get(wikipediaAddress(title));
    const text = html && articleText(html);
    if (!html || !text) return null;
    // A redirect shows the article it leads to, so only the page knows its own name.
    const name = /"wgPageName":("(?:[^"\\]|\\.)*")/.exec(html)?.[1];
    const revision = /"wgRevisionId":(\d+)/.exec(html)?.[1];
    if (!name || !revision) throw new ReferenceUnavailable(`${title} does not say its revision`);
    const article = z.string().parse(JSON.parse(name)).replaceAll('_', ' ');
    return {
      origin: 'wikipedia',
      title: `Wikipedia: ${article}`,
      url: wikipediaAddress(article),
      revision,
      text: fromSection(text, link),
    };
  }

  /**
   * arXiv's own interface for single papers is closed to robots. arXiv sends the title and
   * abstract of every paper to DataCite, which keeps those of the newest version. So that is
   * the version cited, even when the link names an older one.
   */
  async function readArxiv(id: string): Promise<Reference | null> {
    // In a DOI, an old number has no subject class: math/0211159, not math.DG/0211159.
    const paper = id.replace(/v\d+$/, '').replace(/\.[A-Z]{2}\//, '/');
    const doi = encodeURIComponent(`10.48550/arxiv.${paper}`);
    const body = await get(`https://api.datacite.org/dois/${doi}`);
    if (body === null) return null;
    const { titles, descriptions, version } = dataciteReply.parse(JSON.parse(body)).data.attributes;
    const title = oneLine(titles[0]?.title);
    const text = oneLine(
      descriptions.find((each) => each.descriptionType === 'Abstract')?.description,
    );
    if (!title || !text) return null;
    const versioned = version ? `${paper}v${version}` : paper;
    return {
      origin: 'arxiv',
      title: `arXiv: ${title}`,
      url: `https://arxiv.org/abs/${versioned}`,
      revision: versioned,
      text,
    };
  }

  async function readLink(url: string): Promise<Reference | null> {
    const title = wikipediaTitle(url);
    if (title) return readWikipedia(title, url);
    const id = arxivId(url);
    return id ? readArxiv(id) : null;
  }

  // The questions of one published list share their articles.
  const known = new Map<string, Promise<Reference | null>>();

  return {
    read(url) {
      const reading = known.get(url) ?? readLink(url);
      known.set(url, reading);
      reading.catch(() => known.delete(url));
      return reading;
    },

    async readSourceFile(url, commit) {
      const match = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/([^#]+)(?:#.*)?$/.exec(
        url,
      );
      if (!match) return null;
      const [, repository, branch, path] = match;
      return get(`https://raw.githubusercontent.com/${repository}/${commit ?? branch}/${path}`);
    },
  };
}
