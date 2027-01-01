import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { type Dataset, listLeadsSchema } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { findLeads, papersOfSources } from './index.ts';

const NOW = new Date('2027-01-01T12:00:00Z');
const position = (source_url: string) => ({ source_url }) as Dataset['positions'][number];
const positions = [
  ...Array.from({ length: 60 }, (_, n) => position(`https://doi.org/10.1000/p${100 + n}`)),
  position('https://doi.org/10.1000/P100'),
  position('https://website.example/entry'),
];
const EMPTY = { searched_at: null, after: null, leads: [] };
const work = (id: string, title: string, license: string | null = 'cc-by') => ({
  id: `https://openalex.org/${id}`,
  doi: `https://doi.org/10.1000/${id.toLowerCase()}`,
  title,
  publication_year: 2020,
  best_oa_location: { license },
  primary_topic: { subfield: { id: 'https://openalex.org/subfields/1105' } },
});

/** Answers like OpenAlex, and stops like it when its budget for the day is spent. */
function openAlex(budget = Number.POSITIVE_INFINITY) {
  const asked: string[] = [];
  const http: HttpClient = {
    async get(url) {
      if (asked.length >= budget) throw new HttpError(429, url);
      const filter = new URL(url).searchParams.get('filter') ?? '';
      asked.push(filter);
      const results = filter.startsWith('doi:')
        ? [{ id: 'https://openalex.org/W1' }]
        : filter.startsWith('cites')
          ? [
              work('W2', 'Fifty priority research questions in <i>soil</i> ecology'),
              work('W3', 'Open questions in ecology'),
              work('W4', 'Priority research questions: a study protocol'),
              work('W5', 'Key questions in ecology', null),
              work('P101', 'One hundred key questions in ecology'),
            ]
          : [work('W3', 'Open questions in ecology')];
      const body = JSON.stringify({ meta: { count: results.length }, results });
      return { status: 200, body, etag: null };
    },
  };
  return { http, asked };
}

it('starts from the papers of our sources, each once', () => {
  expect(papersOfSources({ positions })).toHaveLength(60);
});

it('keeps free papers that promise a list, and none that we read', async () => {
  const { http } = openAlex();
  const found = await findLeads({ data: { positions }, http, state: EMPTY, now: NOW });
  expect(listLeadsSchema.parse(found)).toMatchObject({
    searched_at: NOW.toISOString(),
    after: null,
    leads: [
      { id: 'W2', title: 'Fifty priority research questions in soil ecology', found: 'citing' },
      { id: 'W3', found: 'cited', license: 'CC-BY-4.0' },
    ],
  });
});

it('goes on the next time where it stopped, and rests for a month after a round', async () => {
  const { http } = openAlex(4);
  const first = await findLeads({ data: { positions }, http, state: EMPTY, now: NOW });
  expect(first).toMatchObject({ searched_at: null, after: '10.1000/p149' });
  const again = openAlex();
  const state = first ?? EMPTY;
  const second = await findLeads({ data: { positions }, http: again.http, state, now: NOW });
  expect(again.asked[0]).toMatch(/^doi:10\.1000\/p150\|/);
  expect(second).toMatchObject({ after: null, searched_at: NOW.toISOString() });
  const later = { data: { positions }, http, state: second ?? EMPTY };
  expect(await findLeads({ ...later, now: new Date('2027-01-20') })).toBeNull();
});
