import { explanationBody } from '@whatssettled/core';
import { volunteerDraftSchema } from '@whatssettled/core/volunteer-drafts';
import { describe, expect, it } from 'vitest';
import type { Draft } from './desk/answers.ts';
import { ANSWERS, readAnswer } from './desk/answers.ts';
import { draftProblems, published, reviewProblem, withLine } from './drafts.ts';
import { brief } from './prompt.ts';
import { EXPLAIN_JOB, SAMPLE_DRAFT, SAMPLE_SOURCE } from './testing.ts';

const html = (text: string) =>
  new Response(text, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const web = (pages: Record<string, string>) =>
  (async (url: string) =>
    url in pages ? html(pages[url] as string) : new Response('', { status: 404 })) as typeof fetch;
const source = { 'https://numbers.example/perfect': SAMPLE_SOURCE };
const change = (more: object): Draft => ({
  ...SAMPLE_DRAFT,
  body: { ...SAMPLE_DRAFT.body, ...more },
});
const problems = (draft: Draft, pages: Record<string, string> = source, job = EXPLAIN_JOB) =>
  draftProblems(web(pages), job, draft);

describe('draftProblems', () => {
  it('finds none in a good one', async () => {
    expect(await problems(SAMPLE_DRAFT)).toEqual([]);
    expect(explanationBody.parse(SAMPLE_DRAFT.body)).toEqual(SAMPLE_DRAFT.body);
  });

  it.each([
    ['status', change({ one_line: { text: 'Is it still open?', cites: ['question'] } }), 'status'],
    ['an unknown source', change({ one_line: { text: 'Is it?', cites: ['s9'] } }), '"s9"'],
  ])('sends back %s', async (_, draft, words) => {
    expect((await problems(draft)).join()).toContain(words);
  });

  it('asks for the exact question where the page has none', async () => {
    const found = await problems(SAMPLE_DRAFT, source, { ...EXPLAIN_JOB, exact: true });
    expect(found.join()).toContain('exact_statement');
  });

  it('sends back advice, but only on health', async () => {
    const terms = [{ term: 'Divisor', meaning: 'Ask your doctor what it means.' }];
    const draft = change({ terms });
    expect(await problems(draft)).toEqual([]);
    const found = await problems(draft, source, { ...EXPLAIN_JOB, health: true });
    expect(found.join()).toContain('tells people what to do');
  });

  it('wants sources whose words are there', async () => {
    const page = 'https://numbers.example/perfect';
    expect((await problems(SAMPLE_DRAFT, {})).join()).toContain('There is no page');
    const other = { [page]: `<p>${'Other words. '.repeat(60)}</p>` };
    expect((await problems(SAMPLE_DRAFT, other)).join()).toContain('is not on its page');
    expect((await problems(SAMPLE_DRAFT, { [page]: '<p></p>' })).join()).toContain(
      'could read none',
    );
  });

  it.each([
    ['a source', 'https://numbers.example/perfect'],
    ['the page of the question', EXPLAIN_JOB.source.url],
  ])('sends back words copied from %s', async (_, url) => {
    const text = SAMPLE_DRAFT.body.what_is_asked[0]?.text ?? '';
    const pages = { ...source, [url]: `${SAMPLE_SOURCE}<p>${text}</p>` };
    expect((await problems(SAMPLE_DRAFT, pages)).join()).toContain('are copied from');
  });
});

describe('a question that the page has already', () => {
  const question = `Is there ${'really '.repeat(25)}an odd perfect number?`;
  const job = { ...EXPLAIN_JOB, question };

  it('stays, however long it is', async () => {
    const own = change({ one_line: { text: question, cites: ['question'] } });
    expect(await problems(own)).not.toEqual([]);
    expect(await problems(own, source, job)).toEqual([]);
    expect(withLine(job, SAMPLE_DRAFT).body.one_line.text).toBe(question);
    expect(withLine(EXPLAIN_JOB, SAMPLE_DRAFT)).toBe(SAMPLE_DRAFT);
  });

  it('is no reason to refuse the rest', () => {
    const quote = SAMPLE_DRAFT.body.one_line.text;
    const issues = [{ type: 'unclear_question' as const, quote, reason: 'x' }];
    const review = { holds: 'no' as const, issues, looked_at: [], not_opened: [], reason: 'x' };
    expect(reviewProblem(EXPLAIN_JOB, SAMPLE_DRAFT, review)).toBeNull();
    expect(reviewProblem(job, SAMPLE_DRAFT, review)).toContain('not yours to check');
  });
});

it('wants a reviewer to quote the text', () => {
  const review = (quote: string) => ({
    holds: 'no' as const,
    issues: [{ type: 'overclaim' as const, quote, reason: 'x' }],
    looked_at: [],
    not_opened: [],
    reason: 'x',
  });
  expect(
    reviewProblem(EXPLAIN_JOB, SAMPLE_DRAFT, review('The question asks for\n an odd one.')),
  ).toBeNull();
  expect(reviewProblem(EXPLAIN_JOB, SAMPLE_DRAFT, review('words of nobody'))).toContain(
    'Copy the words',
  );
  expect(readAnswer('check', { holds: 'yes', reason: 'x' })).toMatchObject({ ok: false });
  expect(readAnswer('check', { holds: 'no', reason: 'x' })).toMatchObject({ ok: false });
});

it('publishes the text with the sources it cites, and nothing about who wrote it', () => {
  const unused = { ...SAMPLE_DRAFT.sources[0], id: 's2' } as Draft['sources'][number];
  const draft = { ...SAMPLE_DRAFT, sources: [...SAMPLE_DRAFT.sources, unused] };
  const one = published({ job: EXPLAIN_JOB, draft, company: 'openai', decided_at: 0 });
  expect(volunteerDraftSchema.parse(one)).toEqual(one);
  expect(one.citations.map(({ id }) => id)).toEqual(['question', 's1']);
  expect(JSON.stringify(one)).not.toContain('Euler proved that the rule');
});

it('shows examples that fit the form', () => {
  const task = {
    job: EXPLAIN_JOB,
    company: 'openai' as const,
    find: null,
    text: null,
    helper: null,
    refused: null,
    list: null,
    refused_lists: [],
    asked: null,
    refused_questions: [],
    expires_at: 0,
  };
  for (const [asks, draft] of [
    ['explain', null],
    ['check', SAMPLE_DRAFT],
  ] as const) {
    const text = brief([{ ...task, asks, draft }]);
    const example = JSON.parse(/ {2}Answer: (\{.*\})/.exec(text)?.[1] as string);
    const filled = JSON.parse(JSON.stringify(example).replaceAll('https://…', 'https://a.example'));
    expect(ANSWERS[asks].safeParse(filled).error).toBeUndefined();
    expect(text).toContain('Is there an odd perfect number?');
  }
});

it('takes a yes only with a word on every source', () => {
  const url = SAMPLE_DRAFT.sources[0]?.url ?? '';
  const others = SAMPLE_DRAFT.sources.slice(1).map((source) => source.url);
  const review = (looked_at: string[], not_opened: string[] = []) =>
    reviewProblem(EXPLAIN_JOB, SAMPLE_DRAFT, {
      holds: 'yes',
      issues: [],
      looked_at: [...others, ...looked_at],
      not_opened,
      reason: 'x',
    });
  expect(review(['https://else.example/'])).toContain(url);
  expect(review([`${url}#section`])).toBeNull();
  expect(review(['https://else.example/'], [url])).toBeNull();
});
