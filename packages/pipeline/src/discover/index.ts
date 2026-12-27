import {
  type Adapter,
  createHttpClient,
  type HttpClient,
  type SourceManifest,
} from '@whatssettled/adapter-kit';
import {
  compareText,
  type Dataset,
  minorProblems,
  type Paper,
  shortHash,
  verdictOf,
} from '@whatssettled/core';
import { type SourceReport, sourceRow } from '../ingest.ts';
import { ulid } from '../ulid.ts';
import { arxiv } from './arxiv.ts';
import { Matcher } from './match.ts';
import { listPosts, matchPost, openPost, type PostMatch } from './news.ts';
import { type FoundPaper, type OaiFeed, readOaiFeed } from './oai.ts';
import { takeReleases } from './releases.ts';
import { type DiscoverState, newLead } from './state.ts';
import { type FeedManifest, websites } from './websites.ts';

/** Raise this when the parser or the matcher changes. It is stored with every run. */
const PARSER_VERSION = '2';

/** A page holds about 1,300 papers, which is two days. A backlog takes several runs. */
const MAX_PAGES = 40;
/** Leads that wait for a reader. Beyond that the oldest are given up. */
const MAX_WAITING = 300;
/** Posts opened on one website in one run. */
const MAX_POSTS = 20;
/** A website that is down for part of a day is no reason to write to the owner. */
const FAILURES_BEFORE_ALERT = 4;

export interface FeedSource {
  readonly manifest: FeedManifest;
  /** Where to begin on the first run. */
  readonly startDay: string;
  /** Whether a paper first appeared late enough to be new to the sources we read. */
  readonly isNew: (nativeId: string) => boolean;
  /** Whether it is so new that it is worth paying a reader for a name in it. */
  readonly isRecent: (nativeId: string) => boolean;
}

/** An arXiv identifier starts with the year and month in which the paper first appeared. */
function firstSeenFrom(month: string): (nativeId: string) => boolean {
  return (nativeId) => /^\d{4}\.\d{4,5}$/.test(nativeId) && nativeId.slice(0, 4) >= month;
}

export const FEEDS: readonly FeedSource[] = [
  {
    manifest: arxiv,
    startDay: '2026-01-01',
    isNew: firstSeenFrom('2601'),
    isRecent: firstSeenFrom('2610'),
  },
  ...websites.map((manifest) => ({
    manifest,
    startDay: '2026-10-01',
    isNew: () => true,
    isRecent: () => true,
  })),
];

export interface DiscoverOptions {
  /** Its papers, links, sources and runs are changed in place. */
  readonly data: Dataset;
  readonly state: DiscoverState;
  readonly feeds?: readonly FeedSource[];
  /** The sources whose own papers are looked through too. */
  readonly adapters?: readonly Adapter[];
  readonly now?: () => Date;
  readonly http?: (manifest: SourceManifest) => HttpClient;
  readonly maxPages?: number;
}

/**
 * Leaves out the pages that a reference work opened for results that are long proved. Many
 * papers name those, none of them settles anything, and reading each one costs money.
 */
function withoutReferences(data: Dataset): Dataset {
  const references = new Set(
    data.sources.filter((row) => row.kind === 'reference').map((row) => row.id),
  );
  const known = new Set(
    data.positions
      .filter((row) => row.match_rule === 'A9' && references.has(row.source_id))
      .filter((row) => verdictOf(row.value) === 'settled')
      .map((row) => row.statement_id),
  );
  const problems = new Set(
    data.statements.filter((row) => known.has(row.id)).map((row) => row.problem_id),
  );
  return { ...data, problems: data.problems.filter((row) => !problems.has(row.id)) };
}

/** Also leaves out questions that few people know, whose titles borrow the names of famous ones. */
function withoutMinor(data: Dataset): Dataset {
  const minor = minorProblems(data);
  return { ...data, problems: data.problems.filter((row) => !minor.has(row.id)) };
}

/**
 * Reads what the feeds announced since the last run and keeps the papers that
 * concern a listed problem. A feed that fails is an alert and stops nothing.
 */
export async function discover(options: DiscoverOptions): Promise<SourceReport[]> {
  const { data, state } = options;
  const now = options.now ?? (() => new Date());
  const wanted = withoutReferences(data);
  takeReleases(data, wanted, state, options.adapters ?? [], now().toISOString());
  const matcher = new Matcher(withoutMinor(wanted));
  const reports: SourceReport[] = [];
  for (const feed of options.feeds ?? FEEDS) {
    const { manifest } = feed;
    const startedAt = now();
    const http =
      options.http?.(manifest) ??
      createHttpClient({
        minIntervalMs: manifest.minIntervalMs,
        alsoHosts: manifest.feed.protocol === 'rss' ? manifest.feed.alsoHosts : [],
      });
    const intake = new Intake(feed, data, state, matcher, startedAt.toISOString());
    let problem: string | null = null;
    try {
      const { feed: address } = manifest;
      if (address.protocol === 'oai-pmh') {
        problem = await readPapers(feed, address, state, http, intake, startedAt, options.maxPages);
      } else await readPosts(feed, address, state, http, intake, matcher);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    const outcome = problem ? 'failed' : intake.changed ? 'ok' : 'unchanged';
    data.sources = [
      ...data.sources.filter((row) => row.id !== manifest.id),
      sourceRow(manifest, false),
    ].sort((a, b) => compareText(a.id, b.id));
    data.runs.push({
      id: ulid(startedAt),
      source_id: manifest.id,
      started_at: startedAt.toISOString(),
      finished_at: now().toISOString(),
      outcome,
      upstream_version: state.cursors[manifest.id] ?? null,
      parser_version: PARSER_VERSION,
      counts_json: { ...intake.counts },
      error: problem,
    });
    const quiet = problem !== null && isPassing(manifest, data);
    reports.push({
      sourceId: manifest.id,
      outcome: quiet ? 'unchanged' : outcome,
      counts: intake.counts,
      problems: problem && !quiet ? [problem] : [],
      notes: problem && quiet ? [`Not reached this time: ${problem}`] : [],
      statusChanges: [],
      degraded: false,
    });
  }
  dropOldestLeads(state);
  return reports;
}

/** Whether a website has failed only a few times in a row, this time included. */
function isPassing({ id, feed }: FeedManifest, data: Dataset): boolean {
  if (feed.protocol === 'oai-pmh') return false;
  const last = data.runs
    .filter((run) => run.source_id === id)
    .sort((a, b) => compareText(b.started_at, a.started_at))
    .slice(0, FAILURES_BEFORE_ALERT);
  return last.length < FAILURES_BEFORE_ALERT || last.some((run) => run.outcome !== 'failed');
}

/** Reads the posts of a website that are new to us, each of them once. */
async function readPosts(
  { manifest, startDay }: FeedSource,
  address: Exclude<FeedManifest['feed'], OaiFeed>,
  state: DiscoverState,
  http: HttpClient,
  intake: Intake,
  matcher: Matcher,
): Promise<void> {
  const listed = (await listPosts(address, http)).filter((post) => post.day >= startDay);
  const urls = new Set(listed.map((post) => post.url));
  const visited = new Set((state.visited[manifest.id] ?? []).filter((url) => urls.has(url)));
  const remember = () => {
    state.visited[manifest.id] = [...visited].sort(compareText);
  };
  remember();
  for (const post of listed.filter(({ url }) => !visited.has(url)).slice(0, MAX_POSTS)) {
    const page = await openPost(post, address, http);
    visited.add(post.url);
    remember();
    const day = page.publishedDay ?? post.day;
    // A sitemap gives the day of the last change, and old posts change too.
    if (page.title === '' || day < startDay) continue;
    intake.takePost(
      {
        // Addresses are long, and the identifier goes into the names of requests.
        nativeId: shortHash(post.url),
        url: post.url,
        title: page.title.replace(/ \| [^|]+$/, ''),
        authors: [manifest.name],
        abstract: '',
        comments: '',
        versionDate: day,
        withdrawn: false,
      },
      matchPost(matcher, page),
    );
  }
}

/** Returns what went wrong, or null. */
async function readPapers(
  { manifest, startDay }: FeedSource,
  address: OaiFeed,
  state: DiscoverState,
  http: HttpClient,
  intake: Intake,
  startedAt: Date,
  maxPages = MAX_PAGES,
): Promise<string | null> {
  // The server refuses a day that has not begun.
  const [since = startDay] = [
    state.cursors[manifest.id] ?? startDay,
    startedAt.toISOString().slice(0, 10),
  ].sort(compareText);
  let pages = 0;
  for await (const page of readOaiFeed(address, since, http)) {
    for (const paper of page.papers) intake.take(paper);
    // Page by page, so that a failure on the way loses only the rest.
    if (page.lastDay && page.lastDay > (state.cursors[manifest.id] ?? '')) {
      state.cursors[manifest.id] = page.lastDay;
    }
    pages += 1;
    if (page.token === null) return null;
    if (pages < maxPages) continue;
    const stuck = page.lastDay !== null && page.lastDay <= since;
    return stuck ? `More than ${maxPages} pages carry the date ${since}` : null;
  }
  return null;
}

/** Sorts the papers of one feed into records and leads. */
class Intake {
  readonly counts = { papers: 0, numbered: 0, named: 0, withdrawn: 0 };
  changed = false;
  readonly #feed: FeedSource;
  readonly #data: Dataset;
  readonly #state: DiscoverState;
  readonly #matcher: Matcher;
  readonly #at: string;
  readonly #papers: Map<string, Paper>;

  constructor(feed: FeedSource, data: Dataset, state: DiscoverState, matcher: Matcher, at: string) {
    this.#feed = feed;
    this.#data = data;
    this.#state = state;
    this.#matcher = matcher;
    this.#at = at;
    this.#papers = new Map(data.papers.map((row) => [row.id, row]));
  }

  take(found: FoundPaper): void {
    this.counts.papers += 1;
    if (!this.#feed.isNew(found.nativeId)) return;
    const id = `${this.#feed.manifest.id}:${found.nativeId}`;
    const known = this.#papers.get(id);
    if (found.withdrawn) {
      this.#state.leads = this.#state.leads.filter((lead) => lead.paper_id !== id);
      if (known && !known.withdrawn) {
        known.withdrawn = true;
        known.version_date = found.versionDate;
        this.counts.withdrawn += 1;
        this.changed = true;
      }
      return;
    }
    if (known?.withdrawn) {
      known.withdrawn = false;
      this.changed = true;
    }

    const recent = this.#feed.isRecent(found.nativeId);
    const matches = this.#matcher.match(found).filter(({ rule }) => rule === 'number' || recent);
    if (matches.length === 0) return;
    const hash = shortHash([found.title, found.abstract, found.comments].join('\n'));
    if (this.#state.seen[id] === hash) return;
    // A paper on its way to the reader is judged first. Its next version comes after that.
    if (this.#state.leads.some((lead) => lead.paper_id === id && lead.batch_id !== null)) return;
    this.#state.seen[id] = hash;
    this.changed = true;
    this.#keep(id, found, known);
    this.#state.leads = this.#state.leads.filter((lead) => lead.paper_id !== id);
    for (const { problemId, rule } of matches) {
      this.counts[rule === 'number' ? 'numbered' : 'named'] += 1;
      this.#state.leads.push(newLead(id, problemId, rule, found));
      if (rule === 'number') this.#list(id, problemId);
    }
  }

  /** Even a number is only a lead here, because a post can give one in passing. */
  takePost(found: FoundPaper, matches: readonly PostMatch[]): void {
    this.counts.papers += 1;
    if (matches.length === 0) return;
    const id = `${this.#feed.manifest.id}:${found.nativeId}`;
    this.changed = true;
    this.#keep(id, found, this.#papers.get(id));
    for (const { problemId, rule, excerpt } of matches) {
      this.counts[rule === 'number' ? 'numbered' : 'named'] += 1;
      this.#state.leads.push(newLead(id, problemId, rule, { ...found, abstract: excerpt }));
    }
  }

  #keep(id: string, found: FoundPaper, known: Paper | undefined): void {
    const row: Paper = {
      id,
      source_id: this.#feed.manifest.id,
      kind: this.#feed.manifest.feed.protocol === 'oai-pmh' ? 'paper' : 'post',
      title: found.title,
      authors_json: [...found.authors],
      url: found.url,
      version_date: found.versionDate,
      withdrawn: false,
      found_at: known?.found_at ?? this.#at,
    };
    if (known) Object.assign(known, row);
    else {
      this.#data.papers.push(row);
      this.#papers.set(id, row);
    }
  }

  /** A number leaves no doubt, so the paper is listed before anyone has read it. */
  #list(paperId: string, problemId: string): void {
    const rows = this.#data.paper_problems;
    if (rows.some((row) => row.paper_id === paperId && row.problem_id === problemId)) return;
    rows.push({
      paper_id: paperId,
      problem_id: problemId,
      match_rule: 'number',
      says: null,
      conditional: false,
      statement_ids_json: [],
      quote: null,
      read_by: null,
      read_at: null,
    });
  }
}

function dropOldestLeads(state: DiscoverState): void {
  const newestFirst = state.leads
    .filter((lead) => lead.batch_id === null && lead.stage === 'read' && lead.rule !== 'number')
    .sort((a, b) => compareText(b.paper_id, a.paper_id));
  const dropped = new Set(newestFirst.slice(MAX_WAITING));
  state.leads = state.leads.filter((lead) => !dropped.has(lead));
}

/** Drops the papers that turned out to concern no problem, so that they are not published. */
export function forgetUnlinkedPapers(data: Dataset, state: DiscoverState): void {
  const wanted = new Set([...data.paper_problems, ...state.leads].map((each) => each.paper_id));
  data.papers = data.papers.filter((paper) => wanted.has(paper.id));
}
