import {
  defineAdapter,
  fetchGit,
  isPlainSetup,
  modelKey,
  type ParsedRecord,
  type RawItem,
  type ReportedScore,
  reportedScoreFacts,
  reportedScoreSchema,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const scoreSchema = z.object({
  benchmark_id: z.string(),
  model_id: z.string(),
  score: z.number(),
  is_self_reported: z.boolean(),
  self_reported_source_link: z.string().nullish(),
  analysis_method: z.string().nullish(),
});
type Score = z.output<typeof scoreSchema>;

const modelSchema = z.object({
  folder: z.string(),
  organization: z.object({ name: z.string() }),
  model: z.object({ name: z.string(), release_date: z.iso.date() }),
  scores: z.array(scoreSchema),
});
type Model = z.output<typeof modelSchema>;

/** GPQA has three sets of questions, and a score counts only when it names this one. */
const DIAMOND = /\bdiamond\b/i;

/**
 * A company's page about a new model often repeats older ones for comparison, and may not
 * say which version of them it means. Models that came out this close together count as new.
 */
const SAME_LAUNCH_DAYS = 60;

function isOwnScore(score: Score): boolean {
  return (
    score.benchmark_id === 'gpqa' &&
    score.is_self_reported &&
    DIAMOND.test(score.analysis_method ?? '') &&
    isPlainSetup(score.analysis_method)
  );
}

/** The newest model that each page reports about. */
function newestByLink(models: readonly Model[]): Map<string, string> {
  const newest = new Map<string, string>();
  for (const { model, scores } of models) {
    for (const { self_reported_source_link: link } of scores) {
      if (link && (newest.get(link) ?? '') < model.release_date) {
        newest.set(link, model.release_date);
      }
    }
  }
  return newest;
}

/** The repository has three files for each model. Together they are one item. */
async function* fetchModels(): AsyncIterable<RawItem> {
  const files = new Map<string, string>();
  let commit = '';
  for await (const { name, body, context } of fetchGit(manifest.git)) {
    files.set(name, body);
    commit = context.commit ?? '';
  }
  const read = (name: string): unknown => JSON.parse(files.get(name) ?? 'null');
  const models = [...files.keys()]
    .filter((name) => name.endsWith('/benchmarks.json'))
    .map((name) => {
      const folder = name.slice(0, -'/benchmarks.json'.length);
      const [owner] = folder.split('/models/');
      return {
        folder,
        organization: read(`${owner}/organization.json`),
        model: read(`${folder}/model.json`),
        scores: read(name),
      };
    });
  const body = JSON.stringify(models);
  yield { name: 'models.json', url: manifest.git.url, body, context: { commit } };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  fetch: fetchModels,

  parse(item): ParsedRecord[] {
    const models = z.array(modelSchema).parse(JSON.parse(item.body));
    const newest = newestByLink(models);
    return models.flatMap(({ folder, organization, model, scores }) => {
      const reported = scores.find(isOwnScore);
      const address = reported?.self_reported_source_link ?? '';
      const link = URL.parse(address);
      if (!reported || link?.protocol !== 'https:') return [];
      const age = Date.parse(newest.get(address) ?? '') - Date.parse(model.release_date);
      if (age > SAME_LAUNCH_DAYS * 86_400_000) return [];
      const fields: ReportedScore = {
        test: 'gpqa-diamond',
        model: model.name,
        model_key: modelKey(reported.model_id),
        organization: organization.name,
        score: reported.score,
        link: link.href,
        reported_at: model.release_date,
      };
      return [
        {
          native_id: `gpqa-diamond/${reported.model_id}`,
          url: `${manifest.homeUrl}/blob/main/${folder}/benchmarks.json`,
          title: model.name,
          fields,
          locator: { commit: item.context.commit ?? null },
        },
      ];
    });
  },

  emit: (record) =>
    reportedScoreFacts(reportedScoreSchema.parse(record.fields), manifest.license.spdx),

  shapeOf: (item) => z.array(z.unknown()).parse(JSON.parse(item.body)),
  guards: { minRecords: 30, maxChangePct: 20, maxGonePct: 10 },
});
