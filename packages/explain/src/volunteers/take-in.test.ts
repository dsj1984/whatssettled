import {
  VOLUNTEER_HEALTH_VERSION,
  VOLUNTEER_PROMPT_VERSION,
  type VolunteerDraft,
} from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { goodDraft, putInWords, sampleData } from '../testing.ts';
import { newDrafts } from './cli.ts';
import { kindsOf } from './held.ts';
import { takeIn } from './take-in.ts';
import { Wordings } from './wording.ts';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('The sample has none.');
  return value;
}
const AT = '2026-12-30T12:00:00.000Z';
function draftOf(data = sampleData()): VolunteerDraft {
  const body = goodDraft();
  const ids = JSON.stringify(body).matchAll(/"cites":\[([^\]]*)\]/g);
  const cited = new Set([...ids].flatMap(([, list]) => JSON.parse(`[${list}]`) as string[]));
  return {
    job: 'explain-P1-00000000',
    problem: 'P1',
    based_on: new Wordings(data).basedOn('P1'),
    company: 'openai',
    decided_at: AT,
    body,
    citations: [...cited].map((id) => ({ id, title: id, url: 'https://a.example/' })),
  };
}

describe('takeIn', () => {
  it('adds a text once, and says that volunteers wrote it', () => {
    const data = sampleData();
    const draft = draftOf(data);
    expect(takeIn(data, [draft, draft])).toMatchObject([
      { id: 'P1.en.v1', model: 'openai', prompt_version: VOLUNTEER_PROMPT_VERSION },
    ]);
    expect(data.explanations).toHaveLength(1);
  });

  it.each([
    ['ai_checked', true],
    ['withdrawn', false],
    ['out_of_date', false],
  ] as const)('keeps a question on the page that is %s: %s', (state, isKept) => {
    const data = sampleData();
    const draft = draftOf(data);
    const text = `Is it ${'very '.repeat(26)}even?`;
    data.questions = [
      {
        problem_id: 'P1',
        language: 'en',
        text,
        based_on_json: ['S11.v1'],
        state,
        model: 'm',
        prompt_version: 'p',
        created_at: AT,
      },
    ];
    const [row] = takeIn(data, [draft]);
    expect(row?.body_json.one_line.text).toBe(isKept ? text : draft.body.one_line.text);
  });

  it('takes texts about medicine without advice, and marks them', () => {
    const data = sampleData();
    data.fields.push({ ...must(data.fields[0]), id: 'medicine', openalex_id: 'fields/27' });
    data.problem_fields.push({
      ...must(data.problem_fields[0]),
      problem_id: 'P1',
      field_id: 'medicine',
    });
    const draft = draftOf(data);
    const terms = [{ term: 'Even', meaning: 'Ask your doctor what it means.' }];
    const unsafe = { ...draft, body: { ...draft.body, terms } };
    expect(takeIn(data, [unsafe], new Set(), undefined, [])).toEqual([]);
    expect(takeIn(data, [draft], new Set(), undefined, ['health'])).toEqual([]);
    expect(takeIn(data, [draft], new Set(), undefined, [])).toMatchObject([
      { prompt_version: VOLUNTEER_HEALTH_VERSION },
    ]);
  });

  it('holds back findings until a sample was read', () => {
    const data = sampleData();
    const draft = draftOf(data);
    const link = { claim_id: 'C1', statement_version_id: 'S11.v1', match_rule: 'A8' };
    data.claim_statements = [{ ...link, effect: 'proves' }];
    expect(kindsOf(data)(draft)).toBe('question');
    data.claim_statements = [{ ...link, effect: 'reports' }];
    expect(takeIn(data, [draft], new Set(), undefined, ['finding'])).toEqual([]);
    expect(takeIn(data, [draft], new Set(), undefined, ['health'])).toHaveLength(1);
  });

  it('leaves out what no longer fits', () => {
    const lines: string[] = [];
    const log = (line: string) => void lines.push(line);
    const data = sampleData();
    const draft = draftOf(data);
    expect(takeIn(data, [{ ...draft, based_on: ['S11.v9'] }], new Set(), log)).toEqual([]);
    expect(takeIn(data, [draft], new Set(['P1']), log)).toEqual([]);
    const loud = { ...draft.body, one_line: { ...draft.body.one_line, text: 'Is it solved?' } };
    expect(takeIn(data, [{ ...draft, body: loud }], new Set(), log)).toEqual([]);
    takeIn(data, [draft]);
    for (const row of data.explanations) row.state = 'withdrawn';
    expect(takeIn(data, [draft], new Set(), log)).toEqual([]);
    expect(lines).toHaveLength(4);
    for (const row of data.explanations) row.state = 'out_of_date';
    expect(takeIn(data, [draft])).toMatchObject([{ id: 'P1.en.v2' }]);
  });
});

it('gives the wording, its source and the parts to describe', () => {
  const data = sampleData();
  expect(new Wordings(data).of('P1')).toMatchObject({
    based_on: ['S11.v1', 'S12.v1'],
    parts: ['S11', 'S12'],
    wording: expect.stringContaining('Claim1 E'),
    source: { name: 'Formal Conjectures' },
  });
  putInWords(data, 'P1');
  expect(new Wordings(data).of('P1')?.wording).toContain('What is S11?');
  expect(new Wordings(data).of('P999')).toBeNull();
});

it('asks for all pages, or those since shortly before the newest text it has', async () => {
  const data = sampleData();
  const draft = draftOf(data);
  takeIn(data, [draft]);
  const other = { ...draft, problem: 'P2' };
  const asked: string[] = [];
  const read = async (url: string) => {
    asked.push(url);
    const isFirst = url.endsWith('page=1');
    return { license: 'x', drafts: [isFirst ? draft : other], next: isFirst ? 2 : null };
  };
  const problems = async (recent: boolean) =>
    (await newDrafts(data.explanations, { recent, read })).map(({ problem }) => problem);
  expect(await problems(true)).toEqual(['P2']);
  expect(asked).toHaveLength(2);
  expect(asked[0]).toContain('since=2026-12-27T12:00:00.000Z');
  expect(await problems(false)).toEqual(['P2']);
  expect(asked[2]).toContain('since=1970-01-01');
});
