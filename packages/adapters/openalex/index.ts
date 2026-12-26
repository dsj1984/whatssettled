import { defineAdapter, type HttpClient, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The most identifiers that one request may name. */
const PER_REQUEST = 100;

const place = z.object({ id: z.string(), display_name: z.string() });
const workSchema = z.object({
  id: z.string(),
  topics: z.array(z.object({ subfield: place, field: place })),
});
/** It joins entries about one paper, and answers a question about the old one with the new. */
const mergeSchema = z.object({ id: z.string(), merge_into_id: z.string() });
const pageSchema = z.object({
  meta: z.object({ merged_ids: z.array(mergeSchema).default([]) }).optional(),
  results: z.array(workSchema),
});

const lastPart = (url: string) => url.split('/').at(-1) ?? url;

async function* fetchWorks(http: HttpClient, ids: readonly string[]): AsyncIterable<RawItem> {
  for (let from = 0; from < ids.length; from += PER_REQUEST) {
    const url = new URL('https://api.openalex.org/works');
    url.searchParams.set('filter', `openalex:${ids.slice(from, from + PER_REQUEST).join('|')}`);
    url.searchParams.set('select', 'id,topics');
    url.searchParams.set('per-page', String(PER_REQUEST));
    const { body } = await http.get(url.href);
    yield { name: `works-${from}.json`, url: url.href, body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  // Raised to ask about new papers without waiting a week.
  parserVersion: '3',

  // Which papers to ask about changes on our side, so there is nothing to compare.
  probe: async () => null,
  fetch: ({ http, known }) => fetchWorks(http, known('openalex')),

  parse(item) {
    const { meta, results } = pageSchema.parse(JSON.parse(item.body));
    return results.flatMap((work) => {
      // Best first. Scores move with every release of OpenAlex, so only the order is kept.
      const subjects = new Map(
        work.topics.map(({ subfield, field }) => [
          subfield.id,
          {
            field: lastPart(field.id),
            subfield: lastPart(subfield.id),
            name: subfield.display_name,
          },
        ]),
      );
      const old = meta?.merged_ids.filter((each) => each.merge_into_id === work.id) ?? [];
      // Our other sources may still know the paper by the old number.
      return [work, ...old].map(({ id }) => ({
        native_id: lastPart(id),
        url: work.id,
        title: null,
        fields: { subjects: [...subjects.values()] },
      }));
    });
  },

  emit: (record) => ({
    refs: [{ scheme: 'openalex', value: record.native_id, relation: 'same' }],
  }),

  shapeOf: (item) => pageSchema.parse(JSON.parse(item.body)).results,
  guards: { minRecords: 2000, maxChangePct: 20, maxGonePct: 5 },
});
