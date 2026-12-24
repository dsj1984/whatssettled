import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { emptyDataset } from '@whatssettled/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { discover, type FeedSource } from './index.ts';
import { Matcher } from './match.ts';
import { matchPost, parseRss, parseSitemap, readPost } from './news.ts';
import type { DiscoverState } from './state.ts';
import { type FeedManifest, websites } from './websites.ts';

const NOW = '2026-12-24T14:00:00.000Z';
const FEED = 'https://research.google/blog/rss/';
const MAP = 'https://www.harmonic.fun/sitemap.xml';
const POST = 'https://research.google/blog/a-proof/';

const rss = (...items: string[]) => `<?xml version="1.0"?><rss><channel>
  <title>Blog</title><link>https://research.google</link>${items.join('')}</channel></rss>`;
const item = (url: string, date: string, body = '<description>Short.</description>') =>
  `<item><title><![CDATA[A &#8220;new&#8221; proof]]></title><link>${url}</link><pubDate>${date}</pubDate>${body}</item>`;
const page = (
  body: string,
  head = '',
) => `<html><head><title>A proof | Harmonic</title>${head}</head>
  <body><nav>Erdős Problem 550</nav><main><article>${body}</article></main><footer>Menu</footer></body></html>`;

function sample() {
  const data = emptyDataset();
  for (const [id, title] of [
    ['P1', 'Erdős Problem 550'],
    ['P2', 'The Borodin–Kostochka conjecture'],
  ] as const) {
    data.problems.push({
      id,
      slug: id.toLowerCase(),
      title,
      lifecycle: 'active',
      successor_id: null,
      featured_rank: null,
      created_at: NOW,
    });
  }
  data.aliases.push({
    problem_id: 'P1',
    alias: 'Erdős 550',
    norm: 'erdos 550',
    kind: 'external_id',
  });
  return data;
}

/** Answers by address. A number is an error with that status. */
class Site implements HttpClient {
  readonly asked: string[] = [];
  readonly #pages: Record<string, string | number>;

  constructor(pages: Record<string, string | number>) {
    this.#pages = pages;
  }

  async get(url: string) {
    this.asked.push(url);
    const body = this.#pages[url] ?? 404;
    if (typeof body === 'number') throw new HttpError(body, url);
    return { status: 200, body, etag: null };
  }
}

describe('reading a website', () => {
  it('reads the posts of an RSS feed', () => {
    const full = '<content:encoded><![CDATA[<p>All of it.</p>]]></content:encoded>';
    const posts = parseRss(
      rss(
        item(POST, 'Tue, 22 Dec 2026 10:00:00 GMT'),
        item('https://a.org/2', 'Mon, 21 Dec 2026 23:30:00 -0500', full),
        item('https://a.org/3', 'soon'),
      ),
    );
    expect(posts).toEqual([
      { url: POST, day: '2026-12-22', title: 'A “new” proof', html: 'Short.' },
      {
        url: 'https://a.org/2',
        day: '2026-12-22',
        title: 'A “new” proof',
        html: '<p>All of it.</p>',
      },
    ]);
  });

  it('takes only the posts out of a sitemap', () => {
    const entry = (loc: string, day = '2026-12-01T00:00:00Z') =>
      `<url><loc>${loc}</loc><lastmod>${day}</lastmod></url>`;
    const start = 'https://a.org/news/';
    const xml = `<urlset>${entry(`${start}one/`)}${entry(start)}${entry('https://a.org/jobs/')}</urlset>`;
    expect(parseSitemap(xml, start).map((post) => post.url)).toEqual([`${start}one/`]);
  });

  it('reads a page by its paragraphs, without menus and scripts', () => {
    const post = readPost(
      page(
        `<h1>Title</h1><p>We <b>prove</b> it&nbsp;for <img class="latex" alt="n>3">.</p>
         <script>let menu = "<p>no</p>";</script><ul><li>One</li><li>Two</li></ul>`,
        '<meta property="article:published_time" content="2026-12-20T08:00:00Z">',
      ),
    );
    expect(post).toEqual({
      title: 'A proof | Harmonic',
      publishedDay: '2026-12-20',
      paragraphs: ['Title', 'We prove it for n>3.', 'One', 'Two'],
    });
  });
});

describe('matching a post', () => {
  const matcher = new Matcher(sample());
  const post = (title: string, ...paragraphs: string[]) => ({
    title,
    publishedDay: null,
    paragraphs,
  });

  it('gives each problem the passages that name it, with their surroundings', () => {
    const [first, second, ...rest] = matchPost(
      matcher,
      post(
        'This week',
        'Hello.',
        'We proved the Borodin–Kostochka conjecture.',
        'It took a day.',
        'In other news, nothing.',
        'Erdős problem 550 fell too.',
      ),
    );
    expect(rest).toEqual([]);
    expect(first).toEqual({
      problemId: 'P2',
      rule: 'name',
      excerpt: 'Hello.\nWe proved the Borodin–Kostochka conjecture.\nIt took a day.',
    });
    expect(second).toEqual({
      problemId: 'P1',
      rule: 'number',
      excerpt: 'In other news, nothing.\nErdős problem 550 fell too.',
    });
  });

  it('takes the start of the post when only the title names the problem', () => {
    const [match] = matchPost(
      matcher,
      post('On Erdős Problem 550', 'It is solved.', 'x'.repeat(5000)),
    );
    expect(match?.excerpt).toBe('It is solved.');
  });

  it('never copies a long passage whole', () => {
    const long = `Erdős problem 550. ${'word '.repeat(2000)}`;
    expect(matchPost(matcher, post('', long))[0]?.excerpt.length).toBeLessThanOrEqual(3000);
  });
});

describe('discover on websites', () => {
  let data: ReturnType<typeof sample>;
  let state: DiscoverState;
  beforeEach(() => {
    data = sample();
    state = { cursors: {}, leads: [], visited: {}, seen: {}, batches: [] };
  });
  const source = (id: string): FeedSource => ({
    manifest: websites.find((each) => each.id === id) as FeedManifest,
    startDay: '2026-10-01',
    isNew: () => true,
    isRecent: () => true,
  });
  const run = async (http: HttpClient, id = 'google-research-blog') => {
    const [report] = await discover({
      data,
      state,
      feeds: [source(id)],
      http: () => http,
      now: () => new Date(NOW),
    });
    return report;
  };
  const list = rss(
    item(POST, 'Tue, 22 Dec 2026 10:00:00 GMT'),
    item('https://research.google/blog/old/', 'Tue, 22 Sep 2026 10:00:00 GMT'),
  );
  const body = page('<p>We solved Erdős problem 550.</p>');

  it('opens a new post once, and lists nothing before it is read', async () => {
    const http = new Site({ [FEED]: list, [POST]: body });
    expect(await run(http)).toMatchObject({ outcome: 'ok', counts: { papers: 1, numbered: 1 } });
    expect(http.asked).toEqual([FEED, POST]);
    expect(data.papers).toMatchObject([
      { kind: 'post', url: POST, title: 'A “new” proof', authors_json: ['Google Research blog'] },
    ]);
    expect(data.paper_problems).toEqual([]);
    expect(state.leads).toMatchObject([
      { problem_id: 'P1', rule: 'number', abstract: 'We solved Erdős problem 550.' },
    ]);

    const again = new Site({ [FEED]: list });
    expect(await run(again)).toMatchObject({ outcome: 'unchanged' });
    expect(again.asked).toEqual([FEED]);
    expect(state.leads).toHaveLength(1);
  });

  it('goes by the feed when a post is gone, and tries again when the site is down', async () => {
    expect((await run(new Site({ [FEED]: list, [POST]: 503 })))?.notes[0]).toContain('HTTP 503');
    expect(state.visited['google-research-blog']).toEqual([]);
    expect(await run(new Site({ [FEED]: list }))).toMatchObject({ outcome: 'unchanged' });
    expect(state.visited['google-research-blog']).toEqual([POST]);
  });

  it('leaves out an old post whose page has changed', async () => {
    const url = 'https://www.harmonic.fun/news/old/';
    const map = `<urlset><url><loc>${url}</loc><lastmod>2026-12-20</lastmod></url></urlset>`;
    const published = '<meta property="article:published_time" content="2025-07-01">';
    await run(
      new Site({ [MAP]: map, [url]: page('Erdős problem 550', published) }),
      'harmonic-news',
    );
    expect(state.leads).toEqual([]);
    expect(state.visited['harmonic-news']).toEqual([url]);
  });

  it('writes to the owner only when a website stays away', async () => {
    const outcomes: (string | undefined)[] = [];
    for (let i = 0; i < 4; i += 1)
      outcomes.push((await run(new Site({ [FEED]: '<rss/>' })))?.outcome);
    expect(outcomes).toEqual(['unchanged', 'unchanged', 'unchanged', 'failed']);
    expect(data.runs.map((row) => row.outcome)).toEqual(Array(4).fill('failed'));
  });
});
