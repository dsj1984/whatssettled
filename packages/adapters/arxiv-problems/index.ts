import {
  defineAdapter,
  type HttpClient,
  mathSubfields,
  type RawItem,
} from '@whatssettled/adapter-kit';
import type { StatementFact } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { openProblemIn, piecesOf, tidyTex } from './says.ts';

const PER_REQUEST = 100;
/** arXiv registers one of these for each paper. */
const DOI_PREFIX = '10.48550/arxiv.';
/** Longer lists of authors end in "and others". */
const MOST_AUTHORS = 5;

const fieldsSchema = z.object({
  authors: z.array(z.string()).min(1),
  /** The day of the first version. */
  posted: z.iso.date(),
  /** The main area, such as `math.CO`. */
  area: z.string(),
  says: z.string().min(1),
  /** Missing in records saved before 2026-12-28. */
  abstract: z.string().min(1).optional(),
});

const answerSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        doi: z.string(),
        titles: z.array(z.object({ title: z.string() })).min(1),
        creators: z.array(
          z.object({
            name: z.string(),
            givenName: z.string().nullish(),
            familyName: z.string().nullish(),
          }),
        ),
        subjects: z.array(z.object({ subject: z.string(), subjectScheme: z.string().nullish() })),
        dates: z.array(
          z.object({
            date: z.string(),
            dateType: z.string(),
            dateInformation: z.string().nullish(),
          }),
        ),
        descriptions: z.array(z.object({ description: z.string(), descriptionType: z.string() })),
      }),
    }),
  ),
});
type Paper = z.infer<typeof answerSchema>['data'][number]['attributes'];

/** DataCite writes "Tao, Terence". */
function authorOf({ name, givenName, familyName }: Paper['creators'][number]): string {
  return givenName && familyName ? `${givenName} ${familyName}` : name;
}

/** The first area is the main one: "Combinatorics (math.CO)". */
function areaOf({ subjects }: Paper): string | undefined {
  const areas = subjects.filter((each) => each.subjectScheme === 'arXiv');
  return /\(([\w.-]+)\)$/.exec(areas[0]?.subject ?? '')?.[1];
}

function textOf({ descriptions }: Paper, type: string): string {
  return descriptions
    .filter((each) => each.descriptionType === type)
    .map((each) => each.description)
    .join(' ');
}

function namesOf(authors: readonly string[]): string {
  return authors.length > MOST_AUTHORS
    ? `${authors.slice(0, MOST_AUTHORS).join(', ')} and others`
    : authors.join(', ');
}

async function* fetchPapers(http: HttpClient, papers: readonly string[]): AsyncIterable<RawItem> {
  for (let from = 0; from < papers.length; from += PER_REQUEST) {
    const url = new URL(manifest.api.path, manifest.api.baseUrl);
    const dois = papers.slice(from, from + PER_REQUEST).map((paper) => DOI_PREFIX + paper);
    url.searchParams.set('ids', dois.join(','));
    url.searchParams.set('page[size]', String(PER_REQUEST));
    const { body } = await http.get(url.href);
    yield {
      name: `papers-${String(from).padStart(5, '0')}.json`,
      url: url.href,
      body,
      context: {},
    };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  probe: async () => null,
  fetch: ({ http, asked }) => fetchPapers(http, asked('arxiv-problem')),

  parse(item) {
    const { data } = answerSchema.parse(JSON.parse(item.body));
    if (data.length === 0) throw new Error(`${item.url} answered without papers`);
    return data.flatMap(({ attributes: paper }) => {
      const number = paper.doi.toLowerCase().replace(DOI_PREFIX, '');
      const posted = paper.dates.find(
        (each) => each.dateType === 'Submitted' && each.dateInformation === 'v1',
      );
      const area = areaOf(paper);
      const abstract = textOf(paper, 'Abstract').replace(/\s+/g, ' ').trim();
      if (!/^\d{4}\.\d{4,5}$/.test(number) || !posted || !area || !abstract) {
        throw new Error(`Not a paper: ${paper.doi}`);
      }
      if (/\bwithdrawn\b/i.test(`${textOf(paper, 'Other')} ${abstract.slice(0, 80)}`)) return [];
      const says = openProblemIn(abstract);
      if (says === null) return [];
      return [
        {
          native_id: number,
          url: `https://arxiv.org/abs/${number}`,
          title: tidyTex(paper.titles[0]?.title ?? ''),
          fields: {
            authors: paper.creators.map(authorOf),
            posted: posted.date.slice(0, 10),
            area,
            says,
            abstract: tidyTex(abstract),
          },
        },
      ];
    });
  },

  /** What the paper asks. Whether it is still open is for a source that keeps track to say. */
  emit(record) {
    const { authors, posted, area, says, abstract } = fieldsSchema.parse(record.fields);
    const key = `arxiv-problem:${record.native_id}`;
    const facts: StatementFact[] = [
      { name: 'Paper', value: `arXiv:${record.native_id}`, url: record.url },
      { name: 'Authors', value: namesOf(authors) },
      { name: 'Posted', value: posted },
    ];
    return {
      page: {
        key,
        // The title is that of the paper, which can be about something it proves.
        title: `Problem in “${record.title}”`,
        label: 'The problem',
        subfields: mathSubfields([area.replace(/^math[.-]/, '')]),
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The problem',
          kind: 'natural',
          language: 'en',
          body: says,
          identity_text: says,
          lean_name: null,
          context_json: {
            facts,
            ...(abstract ? { abstract: piecesOf(abstract) } : {}),
          },
          license_spdx: 'CC0-1.0',
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 2500, maxChangePct: 10, maxGonePct: 5 },
});
