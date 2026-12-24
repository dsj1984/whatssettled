import {
  decodeEntities,
  defineAdapter,
  type HttpClient,
  mathSubfields,
  type RawItem,
} from '@whatssettled/adapter-kit';
import type { StatementFact } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { openProblemIn, tidyTex } from './says.ts';

const PER_REQUEST = 100;
/** Longer lists of authors end in "and others". */
const MOST_AUTHORS = 5;

const fieldsSchema = z.object({
  authors: z.array(z.string()).min(1),
  /** The day of the first version. */
  posted: z.iso.date(),
  /** The main area, such as `math.CO`. */
  area: z.string(),
  says: z.string().min(1),
});

function textsOf(xml: string, element: string): string[] {
  const pattern = new RegExp(`<${element}(?:\\s[^>]*)?>([^<]*)</${element}>`, 'g');
  return [...xml.matchAll(pattern)].map(([, text = '']) =>
    decodeEntities(text).replace(/\s+/g, ' ').trim(),
  );
}

function namesOf(authors: readonly string[]): string {
  return authors.length > MOST_AUTHORS
    ? `${authors.slice(0, MOST_AUTHORS).join(', ')} and others`
    : authors.join(', ');
}

async function* fetchPapers(http: HttpClient, papers: readonly string[]): AsyncIterable<RawItem> {
  for (let from = 0; from < papers.length; from += PER_REQUEST) {
    const url = new URL(manifest.api.path, manifest.api.baseUrl);
    url.searchParams.set('id_list', papers.slice(from, from + PER_REQUEST).join(','));
    url.searchParams.set('max_results', String(PER_REQUEST));
    const { body } = await http.get(url.href);
    yield { name: `papers-${String(from).padStart(5, '0')}.xml`, url: url.href, body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http, asked }) => fetchPapers(http, asked('arxiv-problem')),

  parse(item) {
    const entries = item.body.split('<entry>').slice(1);
    if (entries.length === 0) throw new Error(`${item.url} answered without papers`);
    return entries.flatMap((entry) => {
      const [id = ''] = textsOf(entry, 'id');
      const number = /^https?:\/\/arxiv\.org\/abs\/(\d{4}\.\d{4,5})(?:v\d+)?$/.exec(id)?.[1];
      const [title] = textsOf(entry, 'title');
      const [abstract] = textsOf(entry, 'summary');
      const [published = ''] = textsOf(entry, 'published');
      const area = /<arxiv:primary_category[^>]*\bterm="([^"]+)"/.exec(entry)?.[1];
      if (!number || !title || !abstract || !area) throw new Error(`Not a paper: ${id}`);
      const [comment = ''] = textsOf(entry, 'arxiv:comment');
      if (/\bwithdrawn\b/i.test(`${comment} ${abstract.slice(0, 80)}`)) return [];
      const says = openProblemIn(abstract);
      if (says === null) return [];
      return [
        {
          native_id: number,
          url: `https://arxiv.org/abs/${number}`,
          title: tidyTex(title),
          fields: { authors: textsOf(entry, 'name'), posted: published.slice(0, 10), area, says },
        },
      ];
    });
  },

  /** What the paper asks. Whether it is still open is for a source that keeps track to say. */
  emit(record) {
    const { authors, posted, area, says } = fieldsSchema.parse(record.fields);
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
          },
          license_spdx: 'CC0-1.0',
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 2500, maxChangePct: 10, maxGonePct: 5 },
});
