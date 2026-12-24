import { readFileSync } from 'node:fs';
import type { HttpClient } from '@whatssettled/adapter-kit';
import { type Dataset, deriveChanges, deriveStatuses, emptyDataset } from '@whatssettled/core';
import { type BatchModel, BatchRejected, NO_USAGE } from '@whatssettled/explain';
import { beforeEach, describe, expect, it } from 'vitest';
import { discover, FEEDS, forgetUnlinkedPapers } from './index.ts';
import { erdosNumbersIn, Matcher, namesIn } from './match.ts';
import { parseOaiPage } from './oai.ts';
import { PaperReader, READING_CAP_USD } from './reader.ts';
import { findQuote, type Reading, type ReadRequest, toBatchRequest, weaker } from './reading.ts';
import type { DiscoverState } from './state.ts';

const NOW = '2026-12-24T14:00:00.000Z';
const page = readFileSync(new URL('./fixtures/arxiv-page.xml', import.meta.url), 'utf8');
const lastPage = page.replace(/<resumptionToken.*<\/resumptionToken>/, '<resumptionToken/>');

/** Three problems with one statement each. */
function sample(): Dataset {
  const data = emptyDataset();
  const titles = [
    'Erdős Problem 550',
    'The Borodin–Kostochka conjecture',
    "Thomassen's conjecture on Hamiltonian line graphs",
  ];
  for (const [index, title] of titles.entries()) {
    const n = index + 1;
    data.problems.push({
      id: `P${n}`,
      slug: `problem-${n}`,
      title,
      lifecycle: 'active',
      successor_id: null,
      featured_rank: null,
      created_at: NOW,
    });
    data.statements.push({
      id: `S${n}`,
      problem_id: `P${n}`,
      role: 'main',
      label: 'Main statement',
      sort: 0,
      lifecycle: 'active',
      successor_id: null,
    });
    data.statement_versions.push({
      id: `S${n}.v1`,
      statement_id: `S${n}`,
      kind: 'natural',
      language: 'en',
      body: `What problem ${n} asks`,
      norm_hash: 'a'.repeat(64),
      lean_name: null,
      context_json: {},
      translates_id: null,
      source_record_version_id: null,
      license_spdx: null,
      created_at: NOW,
    });
  }
  data.aliases.push({
    problem_id: 'P1',
    alias: 'Erdős 550',
    norm: 'erdos 550',
    kind: 'external_id',
  });
  data.fields.push({
    id: 'math',
    name: 'Mathematics',
    tier: 'formal',
    parent_id: null,
    scheme_code: null,
    openalex_id: null,
  });
  for (const n of [1, 2, 3]) {
    data.problem_fields.push({ problem_id: `P${n}`, field_id: 'math' });
  }
  return data;
}

function emptyState(): DiscoverState {
  return { cursors: {}, leads: [], visited: {}, seen: {}, batches: [] };
}

/** Answers with these pages in turn and keeps the addresses that were asked for. */
class FakeHttp implements HttpClient {
  readonly asked: URL[] = [];
  readonly #bodies: string[];

  constructor(...bodies: string[]) {
    this.#bodies = bodies;
  }

  async get(url: string) {
    this.asked.push(new URL(url));
    const body = this.#bodies.shift();
    if (body === undefined) throw new Error('HTTP 503');
    return { status: 200, body, etag: null };
  }
}

describe('reading the arXiv feed', () => {
  it('reads titles, authors, abstracts and dates', () => {
    const { papers, lastDay, token } = parseOaiPage(page);
    expect(papers).toHaveLength(5);
    expect(papers[0]).toMatchObject({
      nativeId: '2612.34365',
      url: 'https://arxiv.org/abs/2612.34365',
      title: 'A short proof of Erdős Problem 550',
      authors: ['Jiafu He', 'Yanbo Zhang'],
      comments: '9 pages',
      versionDate: '2026-12-21',
      withdrawn: false,
    });
    expect(papers[1]?.abstract).toContain('$C_*>1/π$');
    expect(papers.map((paper) => paper.withdrawn)).toEqual([false, false, false, false, true]);
    expect(lastDay).toBe('2026-12-22');
    expect(token).toContain('skip%3D');
  });

  it('knows the last page and an empty answer', () => {
    expect(parseOaiPage(lastPage).token).toBeNull();
    const none = parseOaiPage("<error code='noRecordsMatch'>none</error>");
    expect(none).toEqual({ papers: [], lastDay: null, token: null });
  });

  it('refuses an error and a format it cannot read', () => {
    expect(() => parseOaiPage("<error code='badResumptionToken'/>")).toThrow('badResumptionToken');
    expect(() => parseOaiPage('<html>Busy</html>')).toThrow('without records');
    expect(() => parseOaiPage(page.replaceAll('<title>', '<name>'))).toThrow('format changed');
  });
});

describe('matching papers to problems', () => {
  it.each([
    ["Tuza's conjecture on triangle packings", ['tuza conjecture']],
    ['The Borodin–Kostochka conjecture', ['borodin kostochka conjecture']],
    ['Riemann hypothesis', ['riemann hypothesis']],
    ['Conjecture 11.17(b)', []],
    ['Erdős Problem 12', []],
    ['A general problem', []],
    ['Navier–Stokes existence and smoothness', []],
  ])('takes the name out of "%s"', (title, names) => {
    expect(namesIn(title)).toEqual(names);
  });

  it.each([
    ['A short proof of Erdős Problem 550', [550]],
    ['Universal laws: Erdős Problem #522 and more', [522]],
    ["We resolve Erd\\H{o}s Problem~521, and Erd\\H{o}s' problem 7", [521, 7]],
    ['On Erdős problems 12, 13 and 14', [12, 13, 14]],
    ['See Erdős problem 12, 9 pages', [12]],
    ['See erdosproblems.com/367', [367]],
    ['Erdős 1949 problem, and the Erdős problem', []],
  ])('finds the numbers in "%s"', (text, numbers) => {
    expect(erdosNumbersIn(text)).toEqual(numbers);
  });

  const matcher = new Matcher(sample());
  const match = (title: string, abstract = '') => matcher.match({ title, abstract, comments: '' });

  it('does not take the title of a finding for the name of a conjecture', () => {
    const data = sample();
    data.fields.push({
      id: 'psychology',
      parent_id: null,
      name: 'Psychology',
      scheme_code: null,
      openalex_id: null,
      tier: 'empirical',
    });
    data.problem_fields.push({ problem_id: 'P2', field_id: 'psychology' });
    expect(new Matcher(data).names).not.toContain('borodin kostochka conjecture');
    expect(matcher.names).toContain('borodin kostochka conjecture');
  });

  it('tells a number from a name', () => {
    expect(match('A short proof of Erdős Problem 550')).toEqual([
      { problemId: 'P1', rule: 'number' },
    ]);
    expect(match('A proof of the Borodin--Kostochka conjecture')).toEqual([
      { problemId: 'P2', rule: 'name' },
    ]);
  });

  it('does not take a longer name for a shorter one', () => {
    expect(match('An asymptotic bound for the Bermond--Thomassen Conjecture')).toEqual([]);
    expect(match('Counterexamples to Thomassen’s conjecture')).toHaveLength(1);
  });

  it('counts a name in the abstract only where a result is stated', () => {
    const inAbstract = (text: string) => match('Colouring graphs', text).length;
    expect(inAbstract('We prove the Borodin-Kostochka conjecture.')).toBe(1);
    expect(inAbstract('The Borodin-Kostochka conjecture is from 1977.')).toBe(0);
    expect(inAbstract('Assuming the Borodin-Kostochka conjecture, we prove more.')).toBe(0);
  });
});

describe('discover', () => {
  let data: Dataset;
  let state: DiscoverState;
  beforeEach(() => {
    data = sample();
    state = emptyState();
  });
  const run = (http: HttpClient, more: { maxPages?: number; now?: string } = {}) =>
    discover({
      data,
      state,
      feeds: FEEDS.slice(0, 1),
      http: () => http,
      now: () => new Date(more.now ?? NOW),
      ...(more.maxPages ? { maxPages: more.maxPages } : {}),
    });

  it('lists a numbered paper at once and a named one only as a lead', async () => {
    const http = new FakeHttp(page, lastPage);
    const [report] = await run(http);
    expect(report).toMatchObject({ outcome: 'ok', counts: { papers: 10, numbered: 1, named: 1 } });
    expect(data.paper_problems).toMatchObject([
      { paper_id: 'arxiv:2612.34365', problem_id: 'P1', match_rule: 'number', says: null },
    ]);
    expect(state.leads.map((lead) => lead.problem_id)).toEqual(['P1', 'P2']);
    expect(data.runs).toHaveLength(1);
    expect(data.sources).toMatchObject([{ id: 'arxiv', adapter_kind: 'feed' }]);
    // The token is sent back as arXiv meant it, and not encoded twice.
    expect(http.asked[1]?.searchParams.get('resumptionToken')).toContain('verb=ListRecords&');
  });

  it('starts again with the newest day and finds nothing twice', async () => {
    await run(new FakeHttp(lastPage));
    const http = new FakeHttp(lastPage);
    const [report] = await run(http);
    expect(http.asked[0]?.searchParams.get('from')).toBe('2026-12-22');
    expect(report?.outcome).toBe('unchanged');
    expect(state.leads).toHaveLength(2);
    expect(data.papers).toHaveLength(2);
  });

  it('never asks for a day that has not begun', async () => {
    state.cursors.arxiv = '2026-12-25';
    const http = new FakeHttp(lastPage);
    await run(http);
    expect(http.asked[0]?.searchParams.get('from')).toBe('2026-12-24');
  });

  it('keeps what it has read when the feed fails on the way', async () => {
    const [report] = await run(new FakeHttp(page));
    expect(report).toMatchObject({ outcome: 'failed', problems: ['HTTP 503'] });
    expect(state.cursors.arxiv).toBe('2026-12-22');
    expect(data.papers).toHaveLength(2);
  });

  it('spreads a backlog over several runs', async () => {
    const http = new FakeHttp(page, page);
    const [report] = await run(http, { maxPages: 1 });
    expect(http.asked).toHaveLength(1);
    expect(report?.outcome).toBe('ok');
  });

  it('says so when it cannot get past a day', async () => {
    state.cursors.arxiv = '2026-12-22';
    const [report] = await run(new FakeHttp(page), { maxPages: 1 });
    expect(report?.problems[0]).toContain('More than 1 pages');
  });

  it('marks a withdrawn paper and stops reading it', async () => {
    await run(new FakeHttp(lastPage));
    const comments = '<comments>This paper has been withdrawn by the authors</comments>';
    await run(new FakeHttp(lastPage.replace('<comments>9 pages</comments>', comments)));
    expect(data.papers.find((paper) => paper.id === 'arxiv:2612.34365')?.withdrawn).toBe(true);
    expect(state.leads.map((lead) => lead.problem_id)).toEqual(['P2']);
  });

  it('leaves out papers from before the start', async () => {
    await run(new FakeHttp(lastPage.replaceAll('2612.34365', '2512.34365')));
    expect(data.paper_problems).toEqual([]);
  });
});

/** Answers each request with the next reading for its stage. */
class FakeReader implements BatchModel<ReadRequest> {
  readonly sent: ReadRequest[] = [];
  readonly #answer: (request: ReadRequest) => unknown;
  readonly #batches: ReadRequest[][] = [];

  constructor(answer: (request: ReadRequest) => unknown) {
    this.#answer = answer;
  }

  async submit(requests: readonly ReadRequest[]): Promise<string> {
    this.sent.push(...requests);
    return `batch-${this.#batches.push([...requests])}`;
  }

  async collect(id: string) {
    const requests = this.#batches[Number(id.split('-')[1]) - 1] ?? [];
    return new Map(
      requests.map((request) => [
        request.id,
        { json: this.#answer(request), reason: null, usage: NO_USAGE, usd: 0.02 },
      ]),
    );
  }
}

const settles = (statement: string, quote: string): Reading => ({
  verdict: 'settles',
  statement_ids: [statement],
  conditional: false,
  quote,
});

describe('reading papers', () => {
  let data: Dataset;
  let state: DiscoverState;
  beforeEach(async () => {
    data = sample();
    state = emptyState();
    const http = () => new FakeHttp(lastPage);
    await discover({ data, state, http, feeds: FEEDS.slice(0, 1), now: () => new Date(NOW) });
  });
  const readerWith = (model: BatchModel<ReadRequest>) =>
    new PaperReader({
      data,
      state,
      model,
      files: { readSourceFile: async () => null },
      save: async () => forgetUnlinkedPapers(data, state),
      now: () => new Date(NOW),
    });
  const linkOf = (problem: string) => data.paper_problems.find((row) => row.problem_id === problem);
  const headlineOf = (statement: string) =>
    deriveStatuses(data).find((row) => row.statement_id === statement)?.headline_rule;

  async function rounds(model: BatchModel<ReadRequest>, count: number): Promise<void> {
    for (let round = 0; round < count; round += 1) {
      await readerWith(model).send();
      await readerWith(model).collect();
    }
  }
  const byProblem =
    (first: Record<string, unknown>, second = first) =>
    (request: ReadRequest) => {
      const problem = /-(P\d+)-/.exec(request.id)?.[1] ?? '';
      return (request.stage === 'read' ? first : second)[problem];
    };

  it('lists a paper that two readers say settles the problem, and says so in the headline', async () => {
    const model = new FakeReader(
      byProblem({
        P1: settles('S1', 'We give a short proof of Erdős Problem 550'),
        P2: settles('S2', 'We prove this conjecture.'),
      }),
    );
    expect(headlineOf('S2')).toBe('H13');
    const before = deriveStatuses(data);
    await rounds(model, 2);
    expect(model.sent.map((request) => request.stage)).toEqual(['read', 'read', 'check', 'check']);
    expect(linkOf('P2')).toMatchObject({
      says: 'settles',
      statement_ids_json: ['S2'],
      quote: 'We prove this conjecture.',
      read_at: NOW,
    });
    expect(headlineOf('S2')).toBe('H15');
    const [change] = deriveChanges(
      { ...data, statement_status: before },
      deriveStatuses(data),
      '2026-12-25T00:00:00.000Z',
    );
    expect(change?.source_url).toBe('https://arxiv.org/abs/2612.34365');
    expect(state.leads).toEqual([]);

    // New rules are not news for S3, but the papers that came in with them are.
    const older = before.map((row) => ({ ...row, rule_version: 1, headline_text: 'Old words.' }));
    const reported = deriveChanges({ ...data, statement_status: older }, deriveStatuses(data), NOW);
    expect(reported.map((row) => row.statement_id)).toEqual(['S1', 'S2']);

    for (const paper of data.papers) paper.withdrawn = true;
    expect(headlineOf('S2')).toBe('H13');
  });

  it('keeps the weaker reading when the second reader doubts the first', async () => {
    const quote = 'We prove this conjecture.';
    await rounds(
      new FakeReader(
        byProblem(
          { P1: { ...settles('S1', quote), verdict: 'about' }, P2: settles('S2', quote) },
          { P2: { ...settles('S2', quote), verdict: 'partial', statement_ids: [] } },
        ),
      ),
      2,
    );
    expect(linkOf('P2')).toMatchObject({ says: 'partial', statement_ids_json: [] });
    expect(headlineOf('S2')).toBe('H13');
  });

  it('drops a name that means something else, and keeps a number', async () => {
    const answer = (quote: string) => ({ ...settles('S1', quote), verdict: 'different' });
    await rounds(
      new FakeReader(
        byProblem({
          P1: answer('A short proof of Erdős Problem 550'),
          P2: answer('We prove this conjecture.'),
        }),
      ),
      1,
    );
    expect(linkOf('P1')).toMatchObject({ says: 'mentions', statement_ids_json: [] });
    expect(linkOf('P2')).toBeUndefined();
    expect(data.papers.map((paper) => paper.id)).toEqual(['arxiv:2612.34365']);
  });

  it('tries once more when the quote is made up, then gives up', async () => {
    const model = new FakeReader(() => settles('S1', 'We prove everything.'));
    await rounds(model, 3);
    expect(model.sent).toHaveLength(4);
    expect(linkOf('P1')).toMatchObject({ says: null, quote: null });
    expect(linkOf('P2')).toBeUndefined();
  });

  it('ignores statements that were not in the question', async () => {
    const quote = 'We prove this conjecture.';
    await rounds(new FakeReader(byProblem({ P2: settles('S999', quote) })), 2);
    expect(linkOf('P2')).toMatchObject({ says: 'partial', statement_ids_json: [] });
  });

  it('stops at its own monthly limit', async () => {
    state.batches.push({
      id: 'earlier',
      submitted_at: '2026-12-02T00:00:00.000Z',
      reserved_usd: READING_CAP_USD,
      settled: {
        usd: READING_CAP_USD - 0.01,
        input_tokens: 0,
        output_tokens: 0,
        at: '2026-12-02T01:00:00.000Z',
      },
    });
    const model = new FakeReader(() => null);
    expect(await readerWith(model).send()).toBe(0);
    expect(model.sent).toEqual([]);
    expect(state.leads).toHaveLength(2);
  });

  it('owes nothing for a batch that was turned down', async () => {
    const refuse = {
      submit: () => Promise.reject(new BatchRejected('no')),
      collect: async () => null,
    };
    await expect(readerWith(refuse).send()).rejects.toThrow('no');
    expect(state.batches).toEqual([]);
    expect(state.leads.every((lead) => lead.batch_id === null)).toBe(true);
  });

  it('builds requests that the API accepts', async () => {
    const model = new FakeReader(() => null);
    await readerWith(model).send();
    const requests = model.sent.map(toBatchRequest);
    expect(requests).toHaveLength(2);
    for (const { custom_id } of requests) expect(custom_id).toMatch(/^[\w-]{1,64}$/);
    expect(model.sent[0]?.user).toContain('S1: Main statement');
  });
});

describe('two readings', () => {
  it('agree only on what both say', () => {
    const first = { ...settles('S1', 'a'), statement_ids: ['S1', 'S2'] };
    const second = { ...settles('S2', 'b'), conditional: true };
    expect(weaker(first, second)).toEqual({ ...second, statement_ids: ['S2'] });
    expect(weaker(settles('S1', 'a'), settles('S2', 'b'))).toMatchObject({
      verdict: 'partial',
      statement_ids: [],
    });
    expect(weaker({ ...first, verdict: 'partial' }, second)).toMatchObject({
      verdict: 'partial',
      statement_ids: [],
    });
  });

  it('need words that stand in the paper', () => {
    const paper = { title: 'On trees', abstract: 'We prove\n a  bound for $n>3$.' };
    expect(findQuote('We prove a bound', paper)).toBe('We prove a bound');
    expect(findQuote('We prove a better bound', paper)).toBeNull();
    expect(findQuote(' ', paper)).toBeNull();
  });
});
