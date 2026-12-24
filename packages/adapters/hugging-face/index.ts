import {
  defineAdapter,
  isPlainSetup,
  modelKey,
  type ParsedRecord,
  type ReportedScore,
  reportedScoreFacts,
  reportedScoreSchema,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const entrySchema = z.object({
  /** In percent. */
  value: z.number(),
  modelId: z.string().regex(/^[^/]+\/[^/]+$/),
  author: z.object({ name: z.string(), fullname: z.string().nullish() }),
  source: z.object({ url: z.string() }).nullish(),
  notes: z.string().nullish(),
});
type Entry = z.output<typeof entrySchema>;

/**
 * An entry can also hold a score that somebody else measured, or that is copied from
 * the card of another model. Only what a model's own card says is a claim by its makers.
 */
function isOwnCard({ modelId, source }: Entry): boolean {
  const card = `https://huggingface.co/${modelId}`.toLowerCase();
  return source?.url.toLowerCase().replace(/\/$/, '') === card;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const records = new Map<string, ParsedRecord>();
    // Best first, and only the best of a card counts: that is what its makers show.
    for (const entry of z.array(entrySchema).parse(JSON.parse(item.body))) {
      const { modelId, author, value, notes } = entry;
      if (!isOwnCard(entry) || !isPlainSetup(notes)) continue;
      const native_id = `gpqa-diamond/${modelId}`;
      if (records.has(native_id)) continue;
      const model = modelId.split('/')[1] ?? modelId;
      const link = `https://huggingface.co/${modelId}`;
      const fields: ReportedScore = {
        test: 'gpqa-diamond',
        model,
        model_key: modelKey(model),
        organization: author.fullname || author.name,
        score: Number((value / 100).toFixed(5)),
        link,
        reported_at: null,
      };
      records.set(native_id, { native_id, url: link, title: model, fields });
    }
    return [...records.values()];
  },

  emit: (record) =>
    reportedScoreFacts(reportedScoreSchema.parse(record.fields), manifest.license.spdx),

  shapeOf: (item) => z.array(z.unknown()).parse(JSON.parse(item.body)),
  guards: { minRecords: 25, maxChangePct: 20, maxGonePct: 10 },
});
