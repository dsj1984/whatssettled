import { type HttpClient, HttpError, RedirectedAway } from '@whatssettled/adapter-kit';
import { compareText } from '@whatssettled/core';
import { Parser } from 'htmlparser2';
import type { Matcher, ProblemMatch } from './match.ts';
import type { FeedManifest } from './websites.ts';

/** A post as its feed or its sitemap lists it. */
export interface ListedPost {
  readonly url: string;
  readonly title: string;
  /** The day it was published, or for a sitemap the day it last changed. */
  readonly day: string;
  /** The post itself, where the feed carries it. */
  readonly html: string | null;
}

export interface PostPage {
  readonly title: string;
  readonly publishedDay: string | null;
  readonly paragraphs: readonly string[];
}

const FULL_TEXT_LENGTH = 1_000;

function dayOf(text: string): string | null {
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : new Date(date).toISOString().slice(0, 10);
}

/** The texts of the direct children of every element with one of these names. */
function readItems(xml: string, names: readonly string[]): Map<string, string>[] {
  const items: Map<string, string>[] = [];
  let depth = 0;
  let item: Map<string, string> | null = null;
  let field = '';
  const parser = new Parser(
    {
      onopentag(name) {
        if (item) {
          depth += 1;
          if (depth === 1) field = name;
        } else if (names.includes(name)) {
          item = new Map();
          depth = 0;
        }
      },
      ontext(text) {
        if (item && depth === 1) item.set(field, (item.get(field) ?? '') + text);
      },
      onclosetag() {
        if (!item) return;
        if (depth === 0) {
          items.push(item);
          item = null;
        } else depth -= 1;
      },
    },
    { xmlMode: true, decodeEntities: true },
  );
  parser.end(xml);
  return items;
}

const textOf = (item: Map<string, string>, name: string) =>
  (item.get(name) ?? '').replace(/\s+/g, ' ').trim();

export function parseRss(xml: string): ListedPost[] {
  return readItems(xml, ['item']).flatMap((item) => {
    const url = textOf(item, 'link');
    const day = dayOf(textOf(item, 'pubDate'));
    if (!url.startsWith('https://') || day === null) return [];
    const full = item.get('content:encoded') ?? item.get('description') ?? '';
    return [{ url, day, title: inline(textOf(item, 'title')), html: full || null }];
  });
}

export function parseSitemap(xml: string, include: string): ListedPost[] {
  return readItems(xml, ['url']).flatMap((item) => {
    const url = textOf(item, 'loc');
    const day = dayOf(textOf(item, 'lastmod'));
    if (!url.startsWith(include) || url === include || day === null) return [];
    return [{ url, day, title: '', html: null }];
  });
}

const SKIPPED = new Set(
  'script style noscript svg nav header footer aside form button template iframe'.split(' '),
);
const INLINE = new Set(
  'a abbr b bdi cite code del dfn em i img ins kbd mark q s samp small span strong sub sup time u var wbr'.split(
    ' ',
  ),
);

/** The readable text of a page, one entry per block. Menus and scripts are left out. */
export function readPost(html: string): PostPage {
  const paragraphs: { text: string; inMain: boolean }[] = [];
  let current = '';
  let skipped = 0;
  let main = 0;
  let inTitle = false;
  let title = '';
  let heading = '';
  let publishedDay: string | null = null;
  const flush = () => {
    const text = current.replace(/\s+/g, ' ').trim();
    if (text !== '') paragraphs.push({ text, inMain: main > 0 });
    current = '';
  };
  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'meta' && attributes.property === 'og:title')
        heading ||= attributes.content ?? '';
      if (name === 'meta' && attributes.property === 'article:published_time') {
        publishedDay = dayOf(attributes.content ?? '');
      }
      if (name === 'title') inTitle = true;
      if (SKIPPED.has(name)) skipped += 1;
      if (!INLINE.has(name)) flush();
      if (name === 'main' || name === 'article') main += 1;
      // WordPress keeps formulas as pictures with the TeX beside them.
      if (name === 'img' && skipped === 0 && attributes.class?.includes('latex')) {
        current += attributes.alt ?? '';
      }
    },
    ontext(text) {
      if (inTitle) title += text;
      else if (skipped === 0) current += text;
    },
    onclosetag(name) {
      if (name === 'title') inTitle = false;
      if (!INLINE.has(name)) flush();
      if (name === 'main' || name === 'article') main -= 1;
      if (SKIPPED.has(name)) skipped -= 1;
    },
  });
  parser.end(html);
  flush();
  const inMain = paragraphs.filter((each) => each.inMain);
  return {
    title: (heading || title).replace(/\s+/g, ' ').trim(),
    publishedDay,
    paragraphs: (inMain.length > 0 ? inMain : paragraphs).map((each) => each.text),
  };
}

function inline(html: string): string {
  return readPost(html).paragraphs.join(' ');
}

/** What the reader gets of a post. We link to the rest and do not copy it. */
const MAX_EXCERPT = 1_500;

export interface PostMatch extends ProblemMatch {
  /** The passages that name the problem, and what stands around them while there is room. */
  readonly excerpt: string;
}

/** Which of our problems a post names, each with the passages that do. */
export function matchPost(matcher: Matcher, { title, paragraphs }: PostPage): PostMatch[] {
  const rules = new Map<string, ProblemMatch['rule']>();
  const places = new Map<string, number[]>();
  const note = ({ problemId, rule }: ProblemMatch, place: number | null) => {
    if (rule === 'number' || !rules.has(problemId)) rules.set(problemId, rule);
    const known = places.get(problemId) ?? [];
    places.set(problemId, place === null ? known : [...known, place]);
  };
  for (const match of matcher.match({ title, abstract: '', comments: '' })) note(match, null);
  for (const [place, abstract] of paragraphs.entries()) {
    for (const match of matcher.match({ title: '', abstract, comments: '' })) note(match, place);
  }
  return [...rules].map(([problemId, rule]) => {
    // A title says nothing without the start of the post.
    const named = places.get(problemId) ?? [];
    const first = named.length > 0 ? named : [0];
    const wanted = [...first, ...first.flatMap((place) => [place + 1, place - 1])];
    const chosen = new Set<number>();
    let length = 0;
    for (const place of wanted) {
      const paragraph = paragraphs[place];
      if (paragraph === undefined || chosen.has(place)) continue;
      if (chosen.size > 0 && length + paragraph.length > MAX_EXCERPT) continue;
      chosen.add(place);
      length += paragraph.length;
    }
    const excerpt = [...chosen]
      .sort((a, b) => a - b)
      .map((place) => paragraphs[place])
      .join('\n');
    return { problemId, rule, excerpt: excerpt.slice(0, 2 * MAX_EXCERPT) };
  });
}

type WebsiteFeed = Exclude<FeedManifest['feed'], { protocol: 'oai-pmh' }>;

/** The posts that a website lists, oldest first. */
export async function listPosts(feed: WebsiteFeed, http: HttpClient): Promise<ListedPost[]> {
  const { body } = await http.get(feed.url);
  const posts = feed.protocol === 'rss' ? parseRss(body) : parseSitemap(body, feed.include);
  if (posts.length === 0) throw new Error('The website answered without a list of posts');
  return posts.sort((a, b) => compareText(a.day, b.day) || compareText(a.url, b.url));
}

/** Opens a post, unless the feed has all of it or we may not. A post that is gone has no title. */
export async function openPost(
  post: ListedPost,
  feed: WebsiteFeed,
  http: HttpClient,
): Promise<PostPage> {
  const listed = {
    title: post.title,
    publishedDay: post.day,
    paragraphs: readPost(post.html ?? '').paragraphs,
  };
  const enough = (post.html ?? '').length >= FULL_TEXT_LENGTH;
  if (enough || (feed.protocol === 'rss' && !feed.openPosts)) return listed;
  try {
    const page = readPost((await http.get(post.url)).body);
    return { ...page, title: post.title || page.title };
  } catch (error) {
    const gone = error instanceof HttpError && error.status < 500;
    // What the feed says of it is better than nothing. Any other failure is tried again.
    if (gone || error instanceof RedirectedAway) return listed;
    throw error;
  }
}
