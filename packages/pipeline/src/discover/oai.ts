import type { HttpClient } from '@whatssettled/adapter-kit';

/** A paper as a feed describes it. */
export interface FoundPaper {
  /** The feed's own identifier, such as `2612.34365`. */
  readonly nativeId: string;
  readonly url: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly abstract: string;
  readonly comments: string;
  readonly versionDate: string;
  readonly withdrawn: boolean;
}

export interface FeedPage {
  readonly papers: readonly FoundPaper[];
  /** The newest day in the page. Records come in the order of their days. */
  readonly lastDay: string | null;
  /** Null on the last page. */
  readonly token: string | null;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex, decimal, name) => {
    if (name) return ENTITIES[name] ?? whole;
    const code = hex ? Number.parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** The text of every such element. The format nests none of them in itself. */
function elements(xml: string, name: string): string[] {
  const open = new RegExp(`<${name}(?:\\s[^>]*[^/>])?>`, 'g');
  const close = `</${name}>`;
  const found: string[] = [];
  for (let start = open.exec(xml); start; start = open.exec(xml)) {
    const end = xml.indexOf(close, open.lastIndex);
    if (end === -1) break;
    found.push(xml.slice(open.lastIndex, end));
    open.lastIndex = end + close.length;
  }
  return found;
}

function textOf(xml: string, name: string): string {
  return decode(elements(xml, name)[0] ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** arXiv keeps a withdrawn paper and says so at the start of its comments. */
const WITHDRAWN =
  /^\W*(?:th(?:is|e) (?:\w+ )?(?:paper|manuscript|article|submission|preprint|work|version) (?:has been |have been |is |was )?(?:temporarily )?)?withdrawn\b/i;

function readRecord(xml: string): FoundPaper | null {
  const id = textOf(xml, 'id');
  const title = textOf(xml, 'title');
  const versionDate = textOf(xml, 'created');
  if (!/^[\w.\-/]+$/.test(id) || title === '' || !/^\d{4}-\d{2}-\d{2}$/.test(versionDate)) {
    return null;
  }
  const comments = textOf(xml, 'comments');
  return {
    nativeId: id,
    url: `https://arxiv.org/abs/${id}`,
    title,
    authors: elements(xml, 'author').flatMap((author) => {
      const parts = ['forenames', 'keyname', 'suffix'].map((name) => textOf(author, name));
      return parts.filter(Boolean).join(' ') || [];
    }),
    abstract: textOf(xml, 'abstract'),
    comments,
    versionDate,
    withdrawn: WITHDRAWN.test(comments),
  };
}

/** Reads one answer of an OAI-PMH server in arXiv's own format. */
export function parseOaiPage(xml: string): FeedPage {
  const error = /<error code=["'](\w+)["']/.exec(xml)?.[1];
  // A day on which nothing was announced.
  if (error === 'noRecordsMatch') return { papers: [], lastDay: null, token: null };
  if (error) throw new Error(`The feed answered with the error ${error}`);
  const records = elements(xml, 'record');
  if (records.length === 0) throw new Error('The feed answered without records');

  const described = records.filter((record) => !/<header[^>]*status="deleted"/.test(record));
  const papers = described.flatMap((record) => readRecord(record) ?? []);
  if (papers.length < described.length * 0.99) {
    throw new Error(
      `The format changed: ${described.length - papers.length} of ${described.length} records could not be read`,
    );
  }
  const days = records.map((record) => textOf(record, 'datestamp')).sort();
  return {
    papers,
    lastDay: days.at(-1) ?? null,
    token: textOf(xml, 'resumptionToken') || null,
  };
}

export interface OaiFeed {
  readonly url: string;
  readonly metadataPrefix: string;
  readonly set: string;
}

/** Everything announced since a day, that day included. */
export async function* readOaiFeed(
  feed: OaiFeed,
  since: string,
  http: HttpClient,
): AsyncIterable<FeedPage> {
  let query: Record<string, string> = {
    metadataPrefix: feed.metadataPrefix,
    set: feed.set,
    from: since,
  };
  for (;;) {
    const url = new URL(feed.url);
    for (const [key, value] of Object.entries({ verb: 'ListRecords', ...query })) {
      url.searchParams.set(key, value);
    }
    const page = parseOaiPage((await http.get(url.href)).body);
    yield page;
    if (page.token === null) return;
    // arXiv sends its token already encoded for a link.
    query = { resumptionToken: decodeURIComponent(page.token) };
  }
}
