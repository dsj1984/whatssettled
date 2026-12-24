import {
  defineAdapter,
  modelKey,
  type OutsideRun,
  type OutsideScore,
  outsideScoreSchema,
  type ParsedRecord,
  parseCsv,
  type RawItem,
  readStatus,
  SCORE_TESTS,
  type ScoreTest,
} from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Epoch's names of the tests that we follow. It runs others, some of them private. */
const TESTS: Readonly<Record<string, ScoreTest>> = { 'GPQA diamond': 'gpqa-diamond' };

/** How a run ended. */
const ENDED = { Success: true } as const;

/** How long the model may think, which Epoch writes after its name: "gpt-5_high", "x_16K". */
const SETTING = /_(none|minimal|low|medium|high|xhigh|max|\d+K)$/i;

/** Rows for a chain of several models, where one answers what another refused. */
const SEVERAL_MODELS = /fallback/i;

type Row = Record<string, string>;

function runOf(row: Row): OutsideRun {
  return {
    id: row.id_runs ?? '',
    setting: SETTING.exec(row.model ?? '')?.[1]?.toLowerCase() ?? null,
    score: Number(row.best_score),
    stderr: Number(row.stderr),
    ran_at: row.started_at?.slice(0, 10) || null,
    link: URL.parse(row['log viewer'] ?? '')?.href ?? manifest.homeUrl,
  };
}

/** One entry for each model and test, with every run of it. */
function parseModels(item: RawItem): ParsedRecord[] {
  const models = new Map<string, { name: string; fields: OutsideScore }>();
  for (const row of parseCsv(item.body)) {
    const test = TESTS[row.task ?? ''];
    const model = row.model ?? '';
    if (!test || SEVERAL_MODELS.test(`${model} ${row.comments}`)) continue;
    // A run without a score or its margin cannot be compared with anything.
    if (!readStatus(ENDED, row.Status ?? '') || !row.best_score || !row.stderr) continue;
    const name = model.replace(SETTING, '');
    const model_key = modelKey(name);
    const id = `${test}/${model_key}`;
    const known = models.get(id);
    const runs = [...(known?.fields.runs ?? []), runOf(row)].sort((a, b) => (a.id < b.id ? -1 : 1));
    models.set(id, { name: known?.name ?? name, fields: { test, model_key, runs } });
  }
  return [...models].map(([native_id, { name, fields }]) => ({
    native_id,
    url: manifest.homeUrl,
    title: `${name} on ${SCORE_TESTS[fields.test].name}`,
    fields: { ...fields },
  }));
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: parseModels,

  /** What a run says depends on what was reported, so `pnpm claims` compares the two. */
  emit(record) {
    outsideScoreSchema.parse(record.fields);
    return {};
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 150, maxChangePct: 10, maxGonePct: 5 },
});
