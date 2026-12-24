import { setTimeout as sleep } from 'node:timers/promises';
import {
  decodeEntities,
  defineAdapter,
  type HttpClient,
  mathSubfields,
  type RawItem,
} from '@whatssettled/adapter-kit';
import type { StatementFact } from '@whatssettled/core';
import { z } from 'zod';
import { MIN_VOTES, MIN_VOTES_ANSWERED, manifest } from './manifest.ts';

/** Programs without a key may not ask for more pages of one list. */
const MAX_PAGES = 25;
/** A question can be in two of them. "Unanswered" there means: no answer that earned a vote. */
const LISTS = [
  {
    name: 'answered',
    path: '/search/advanced',
    query: { accepted: 'False', min: MIN_VOTES_ANSWERED },
  },
  { name: 'unanswered', path: '/questions/unanswered', query: { min: MIN_VOTES + 3 } },
  {
    name: 'unanswered-low',
    path: '/questions/unanswered',
    query: { min: MIN_VOTES, max: MIN_VOTES + 2 },
  },
];
/** Only the step a question has reached is kept. The exact number changes every week. */
const STEPS = [200, 100, 50, 25, MIN_VOTES];
/** Questions that ask for opinions or for a list have no answer to find. */
const NO_PROBLEM = new Set(['big-list', 'soft-question', 'career', 'teaching', 'advice']);

const pageSchema = z.object({
  items: z.array(
    z.object({
      question_id: z.int().positive(),
      title: z.string().min(1),
      link: z.url({ protocol: /^https$/ }),
      score: z.int(),
      tags: z.array(z.string()),
      creation_date: z.int().positive(),
      closed_date: z.int().optional(),
      owner: z.object({ display_name: z.string().optional(), link: z.url().optional() }),
    }),
  ),
  has_more: z.boolean(),
  backoff: z.number().optional(),
});

const fieldsSchema = z.object({
  /** Null for someone who has left the site. */
  asker: z.string().nullable(),
  asker_url: z.url().nullable(),
  asked: z.iso.date(),
  votes: z.int(),
  areas: z.array(z.string()),
});

async function* fetchList(
  http: HttpClient,
  { name, path, query }: (typeof LISTS)[number],
  asked: ReadonlySet<string>,
): AsyncIterable<RawItem> {
  for (let page = 1; ; page += 1) {
    // The rest would look as if it had left the site.
    if (page > MAX_PAGES) throw new Error(`More than ${MAX_PAGES} pages of ${name}. Split it`);
    const url = new URL(manifest.api.path + path, manifest.api.baseUrl);
    for (const [key, value] of Object.entries({ ...manifest.api.query, ...query, page })) {
      url.searchParams.set(key, String(value));
    }
    const { body } = await http.get(url.href);
    const { items, has_more, backoff } = pageSchema.parse(JSON.parse(body));
    const listed = items.map((each) => String(each.question_id)).filter((id) => asked.has(id));
    yield {
      name: `${name}-${String(page).padStart(2, '0')}.json`,
      url: url.href,
      body,
      context: { listed: listed.join(' ') },
    };
    if (backoff) await sleep(backoff * 1000);
    if (!has_more) return;
  }
}

async function* fetchQuestions(http: HttpClient, asked: ReadonlySet<string>) {
  for (const list of LISTS) yield* fetchList(http, list, asked);
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http, asked }) => fetchQuestions(http, new Set(asked('mathoverflow'))),

  parse({ body, context }) {
    const listed = new Set((context.listed ?? '').split(' '));
    return pageSchema.parse(JSON.parse(body)).items.flatMap((question) => {
      const { question_id, title, score, tags, owner, creation_date, closed_date } = question;
      if (!listed.has(String(question_id)) || closed_date !== undefined) return [];
      if (tags.some((tag) => NO_PROBLEM.has(tag))) return [];
      return [
        {
          native_id: String(question_id),
          url: question.link,
          title: decodeEntities(title).replace(/\s+/g, ' ').trim(),
          fields: {
            asker: owner.display_name ? decodeEntities(owner.display_name) : null,
            asker_url: owner.link ?? null,
            asked: new Date(creation_date * 1000).toISOString().slice(0, 10),
            votes: STEPS.find((step) => score >= step) ?? MIN_VOTES,
            // Tags for areas look like `co.combinatorics`.
            areas: tags.flatMap((tag) => /^([a-z]{2})\./.exec(tag)?.[1] ?? []),
          },
        },
      ];
    });
  },

  /** Who asked what. Whether it is still open is for a source that keeps track to say. */
  emit(record) {
    const { asker, asker_url, asked, votes, areas } = fieldsSchema.parse(record.fields);
    const key = `mathoverflow:${record.native_id}`;
    const facts: StatementFact[] = [
      {
        name: 'Asked by',
        value: asker ?? 'Someone who has left the site',
        ...(asker_url ? { url: asker_url } : {}),
      },
      { name: 'Asked', value: asked },
      { name: 'Votes', value: `${votes} or more` },
    ];
    return {
      page: {
        key,
        title: record.title ?? key,
        label: 'The question',
        subfields: mathSubfields(areas),
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          // Its license would spread to our own data, so the text stays there.
          body: null,
          identity_text: key,
          lean_name: null,
          context_json: {
            facts,
          },
          license_spdx: null,
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 500, maxChangePct: 10, maxGonePct: 5 },
});
