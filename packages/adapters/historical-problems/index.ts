import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, REPO } from './manifest.ts';
import { PROBLEMS } from './names.ts';

const STATUS = { OPEN: 'stated_open', IN_PROGRESS: 'stated_open' } as const;

const fieldsSchema = z.object({ era: z.string(), status: z.string() });

/** Importance, number, title with a link, category, era, why it matters, status. */
const ROW =
  /^\| `[^`|]*` \| `(\d{3})` \| \[.*?\]\(\.\/(problems\/[\w.-]+)\/README\.md\)[^|]*\|[^|]*\| ([^|]*) \|.*\| `([A-Z_]+)[^`|]*` \|$/gm;

const rowsIn = (item: RawItem) =>
  [...item.body.matchAll(ROW)].map(([, id = '', folder = '', era = '', status = '']) => ({
    id,
    folder,
    era: era.trim(),
    status,
  }));

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsIn(item).flatMap(({ id, folder, era, status }) => {
      const title = PROBLEMS[id]?.title;
      // Its answers are the work of one person, and nobody else has checked them yet.
      if (!title || status === 'SOLVED') return [];
      const url = `${REPO}/tree/HEAD/${folder}`;
      return [{ native_id: id, url, title, fields: { era, status } }];
    }),

  emit(record) {
    const { era, status } = fieldsSchema.parse(record.fields);
    const problem = PROBLEMS[record.native_id];
    if (!problem) throw new Error(`${record.native_id} is not in names.ts`);
    return listedFacts({
      key: `historical-problem:${record.native_id}`,
      title: problem.title,
      label: 'The question',
      question: null,
      subfield: problem.subfield,
      tier: 'interpretive',
      value: readStatus(STATUS, status),
      word: status,
      url: record.url,
      article: record.url,
      facts: [{ name: 'From', value: era }],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 60, maxChangePct: 20, maxGonePct: 20 },
});
