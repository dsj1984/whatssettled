import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { emptyDataset, shortHash } from '@whatssettled/core';
import { type BatchModel, NO_USAGE } from '@whatssettled/explain';
import { beforeEach, describe, expect, it } from 'vitest';
import { READING_CAP_USD } from '../discover/reader.ts';
import { GitHub, type Repository } from './github.ts';
import { linkedRepositories, Scout } from './index.ts';
import {
  isWorthAdding,
  type Judgement,
  type JudgeRequest,
  scoreOf,
  toBatchRequest,
} from './judge.ts';
import { proposals, propose } from './report.ts';
import type { JudgedCandidate, ScoutState } from './state.ts';

const NOW = '2026-12-24T14:00:00.000Z';
const good: Judgement = {
  holds: 'registry',
  summary: 'A list of open problems with their status.',
  stable_ids: true,
  status_words: true,
  machine_format: true,
  independent: true,
};
const repository = (full_name: string, more: Partial<Repository> = {}): Repository => ({
  full_name,
  description: 'Problems',
  stargazers_count: 10,
  pushed_at: '2026-12-01T00:00:00Z',
  archived: false,
  fork: false,
  license: { spdx_id: 'MIT' },
  ...more,
});
const judged = (name: string, judgement: Judgement | null, links = 0): JudgedCandidate => ({
  repository: name,
  stars: 10,
  license: null,
  changed_on: '2026-12-01',
  links,
  judged_on: '2026-12-24',
  judgement,
  reported: false,
});

describe('the scorecard', () => {
  it('needs the right contents and all but one of the points', () => {
    expect(scoreOf(good)).toBe(10);
    expect(isWorthAdding({ ...good, stable_ids: false })).toBe(true);
    expect(isWorthAdding({ ...good, stable_ids: false, independent: false })).toBe(false);
    expect(isWorthAdding({ ...good, holds: 'single' })).toBe(false);
  });
});

describe('the search for new sources', () => {
  let state: ScoutState;
  let time: string;
  let results: Repository[];
  let sent: JudgeRequest[];
  let spentElsewhere: number;
  const data = emptyDataset();
  beforeEach(() => {
    state = { searched_at: null, waiting: [], judged: [], batches: [] };
    time = NOW;
    results = [repository('ada/problems')];
    sent = [];
    spentElsewhere = 0;
  });

  const model: BatchModel<JudgeRequest> = {
    submit: async (requests) => {
      sent.push(...requests);
      return `batch-${sent.length}`;
    },
    collect: async () =>
      new Map(sent.map(({ id }) => [id, { json: good, reason: null, usage: NO_USAGE, usd: 0.01 }])),
  };
  const scout = () =>
    new Scout({
      data,
      state,
      model,
      github: {
        search: async () => results,
        repository: async (name) => repository(name),
        describe: async () => 'README:\nA list.',
      },
      save: async () => {},
      otherCharges: () => [
        {
          submitted_at: NOW,
          reserved_usd: spentElsewhere,
          settled: null,
        },
      ],
      now: () => new Date(time),
    });

  it('has each new repository judged once', async () => {
    expect(await scout().search()).toBe(1);
    expect(await scout().send()).toBe(1);
    expect(sent[0]?.id).toBe(shortHash('ada/problems'));
    expect(toBatchRequest(sent[0] as JudgeRequest).custom_id).toMatch(/^[\w-]{1,64}$/);
    expect(await scout().collect()).toBe(1);
    expect(state.waiting).toEqual([]);
    expect(state.judged).toMatchObject([{ repository: 'ada/problems', judgement: good }]);

    time = '2027-01-10T14:00:00.000Z';
    results = [repository('Ada/Problems'), repository('ben/claims')];
    expect(await scout().search()).toBe(0);
    time = '2027-01-24T14:00:00.000Z';
    expect(await scout().search()).toBe(1);
    expect(state.waiting.map((each) => each.repository)).toEqual(['ben/claims']);
  });

  it('leaves out what is read already, old, archived or a copy', async () => {
    results = [
      repository('OpenAI/math'),
      repository('a/old', { pushed_at: '2025-01-01T00:00:00Z' }),
      repository('a/archived', { archived: true }),
      repository('a/fork', { fork: true }),
    ];
    expect(await scout().search()).toBe(0);
  });

  it('shares the monthly limit with the paper reader', async () => {
    spentElsewhere = READING_CAP_USD;
    await scout().search();
    expect(await scout().send()).toBe(0);
    expect(state.waiting).toHaveLength(1);
  });

  it('counts the links from our records', () => {
    const row = (url: string) => ({ source_url: url }) as (typeof data.positions)[number];
    const positions = [
      row('https://github.com/ada/problems/blob/main/1.md'),
      row('https://raw.githubusercontent.com/ada/problems/main/2.md'),
      row('https://example.org/ada/problems'),
    ];
    expect([...linkedRepositories({ ...data, positions })]).toEqual([['ada/problems', 2]]);
  });
});

describe('the proposal', () => {
  function issues(open = [{ number: 7, title: 'Sources worth adding, November 2026' }]) {
    const calls: string[] = [];
    let body = '';
    return {
      calls,
      body: () => body,
      open: async () => open,
      create: async (title: string, label: string, text: string) => {
        calls.push(`create ${label}: ${title}`);
        body = text;
      },
      close: async (number: number) => {
        calls.push(`close ${number}`);
      },
    };
  }

  it('is one issue with the best five, and replaces the last one', async () => {
    const all = [
      judged('a/none', null),
      judged('a/weak', { ...good, status_words: false }),
      ...[1, 2, 3, 4, 5].map((n) => judged(`a/good-${n}`, good, n)),
    ];
    expect(proposals(all).map((each) => each.repository)).toEqual(
      [5, 4, 3, 2, 1].map((n) => `a/good-${n}`),
    );
    const tracker = issues();
    expect(await propose(all, new Date(NOW), tracker)).toBe(5);
    expect(tracker.calls).toEqual([
      'create new-source: Sources worth adding, December 2026',
      'close 7',
    ]);
    expect(tracker.body()).toContain('looked at 7 repositories');
    // The next run has nothing new to tell.
    expect(await propose(all, new Date(NOW), tracker)).toBe(0);
    expect(tracker.calls).toHaveLength(2);
  });

  it('keeps text from strangers inert', async () => {
    const tracker = issues([]);
    const summary = 'Ask @owner | see [this](https://evil.example) <img src=x> `code`';
    await propose([judged('a/b', { ...good, summary })], new Date(NOW), tracker);
    expect(tracker.body()).toContain('| Ask owner see this (https: evil example) img src x code |');
  });

  it('stays unreported when the issue could not be opened', async () => {
    const all = [judged('a/b', good)];
    const broken = { ...issues(), create: () => Promise.reject(new Error('GitHub answered 503')) };
    await expect(propose(all, new Date(NOW), broken)).rejects.toThrow('503');
    expect(all[0]?.reported).toBe(false);
  });
});

describe('GitHub', () => {
  const http = (answer: (url: URL) => unknown): HttpClient => ({
    get: async (address) => {
      const url = new URL(address);
      const body = answer(url);
      if (body === undefined) throw new HttpError(404, address);
      return {
        status: 200,
        body: typeof body === 'string' ? body : JSON.stringify(body),
        etag: null,
      };
    },
  });

  it('reads the search results, the files and the README', async () => {
    const github = new GitHub(
      http((url) => {
        if (url.pathname === '/search/repositories')
          return { items: [repository(`a/${url.searchParams.get('per_page')}`)] };
        if (url.pathname.endsWith('/contents'))
          return [
            { name: 'data', type: 'dir' },
            { name: 'a.csv', type: 'file' },
          ];
        return url.pathname.endsWith('/readme') ? `# Title ${'x'.repeat(9000)}` : undefined;
      }),
    );
    expect((await github.search('q', 5)).map((each) => each.full_name)).toEqual(['a/5']);
    const about = await github.describe(repository('a/b'));
    expect(about).toContain('Files: data/, a.csv');
    expect(about.length).toBeLessThan(6200);
    expect(await github.repository('a/gone')).toBeNull();
  });
});
