import {
  type FactsInput,
  factsSchema,
  nameActor,
  type OutsideRun,
  outsideScoreSchema,
  percent,
  type ReportedScore,
  reportedScoreSchema,
  SCORE_TESTS,
} from '@whatssettled/adapter-kit';
import type { Entry } from './entries.ts';

/**
 * Where the makers of a model say what it scored. When two of them name one model, the
 * first counts, because its entries come from the makers themselves.
 */
const REPORTERS = ['hugging-face', 'llm-stats'] as const;
/** Runs the same tests itself. */
const OUTSIDE = 'epoch';

const SOURCES: readonly string[] = [...REPORTERS, OUTSIDE];

/** Whether what an entry says depends on `withComparedScores`. */
export function isOfScores({ sourceId }: Entry): boolean {
  return SOURCES.includes(sourceId);
}

const TESTER = nameActor('Epoch AI', 'organization', 'https://epoch.ai');

/** A model that was told to think briefly can score lower for that reason alone. */
const LITTLE_THOUGHT: readonly string[] = ['none', 'minimal', 'low', 'medium', '16k', '27k'];

/** Random error alone moves a score by more than this in one run out of twenty. */
const MARGINS = 2;

export interface Comparison {
  readonly run: OutsideRun;
  readonly value: 'passed' | 'failed';
}

/**
 * Compares a reported score with the best outside run. Null when the runs cannot tell: a
 * lower score says nothing if the model was given little time to think, or if guessing
 * would have done better, which means that the run went wrong or the test is too hard for it.
 */
export function compareScore(
  { test, score }: Pick<ReportedScore, 'test' | 'score'>,
  runs: readonly OutsideRun[],
): Comparison | null {
  const [run] = runs.toSorted((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  if (!run) return null;
  if (run.score >= score - MARGINS * run.stderr) return { run, value: 'passed' };
  const isFair =
    !LITTLE_THOUGHT.includes(run.setting ?? '') && run.score >= SCORE_TESTS[test].chance;
  return isFair ? { run, value: 'failed' } : null;
}

/** "o3-mini" is "o3-mini-2025-01-31" when the tester knows only one model of that name. */
function findRuns(
  outside: ReadonlyMap<string, Entry>,
  test: string,
  model: string,
): Entry | undefined {
  const exact = outside.get(`${test}/${model}`);
  if (exact) return exact;
  const dated = [...outside].filter(([key]) => {
    const [start, rest] = [`${test}/${model}`, key.slice(test.length + 1 + model.length)];
    return key.startsWith(start) && /^20\d{6}$/.test(rest);
  });
  return dated.length === 1 ? dated[0]?.[1] : undefined;
}

function checkFacts(reported: Entry, { run, value }: Comparison): FactsInput {
  const { test } = reportedScoreSchema.parse(reported.record.fields);
  const { name } = SCORE_TESTS[test];
  const thought = run.setting === null ? '' : `, with thinking set to “${run.setting}”`;
  const got = `${percent(run.score)}, give or take ${percent(MARGINS * run.stderr)}${thought}`;
  const key = 'run';
  return {
    actors: [TESTER],
    claims: [
      {
        key,
        kind: 'result',
        title: `${TESTER.name} ran ${name}`,
        claimed_at: run.ran_at,
        not_shown: null,
        source_url: run.link,
        actor_ids: [TESTER.id],
        same_as: `${reported.id}#score`,
      },
    ],
    evidence: [
      {
        key,
        claim_key: key,
        kind: 'computation',
        url: run.link,
        version_ref: null,
        external_id: run.id,
        details_json: {
          repeat: 'reproduced',
          by: TESTER.name,
          title: `${TESTER.name}’s own run of ${name}`,
          year: run.ran_at?.slice(0, 4) ?? null,
          result: value,
          got,
          shares_authors: false,
        },
        stance: value === 'failed' ? 'attacks' : 'supports',
      },
    ],
    assertions: [
      {
        claim_key: key,
        dimension: 'reproduced',
        value,
        actor_id: TESTER.id,
        method: 'derived',
        method_detail: `Compared by us: ${got}`,
        evidence_key: key,
        source_url: run.link,
        asserted_at: run.ran_at,
      },
    ],
  };
}

/** The entries of one source by test and model, without models that two makers claim. */
function byModel(entries: readonly Entry[]): Map<string, Entry> {
  const found = new Map<string, Entry | null>();
  for (const entry of entries) {
    const { test, model_key } = reportedScoreSchema.parse(entry.record.fields);
    const key = `${test}/${model_key}`;
    found.set(key, found.has(key) ? null : entry);
  }
  return new Map([...found].flatMap(([key, entry]) => (entry ? [[key, entry] as const] : [])));
}

const NOTHING = factsSchema.parse({});

/**
 * Sets what makers reported beside what an outside run got. Only a score with both gets a
 * page, so every other entry of these sources is left with nothing to say. The check is
 * written on the outside run's own entry, which keeps it clear where each part comes from.
 */
export function withComparedScores(entries: readonly Entry[]): Entry[] {
  const standing = (source: string) =>
    entries.filter((entry) => entry.sourceId === source && !entry.gone);
  const outside = new Map(
    standing(OUTSIDE).map((entry) => {
      const { test, model_key } = outsideScoreSchema.parse(entry.record.fields);
      return [`${test}/${model_key}`, entry] as const;
    }),
  );
  const facts = new Map<string, Entry['facts']>();
  const taken = new Set<string>();
  for (const reporter of REPORTERS) {
    for (const entry of byModel(standing(reporter)).values()) {
      const reported = reportedScoreSchema.parse(entry.record.fields);
      const run = findRuns(outside, reported.test, reported.model_key);
      if (!run || taken.has(run.id)) continue;
      taken.add(run.id);
      const compared = compareScore(reported, outsideScoreSchema.parse(run.record.fields).runs);
      if (!compared) continue;
      facts.set(entry.id, entry.facts);
      facts.set(run.id, factsSchema.parse(checkFacts(entry, compared)));
    }
  }
  return entries.map((entry) =>
    isOfScores(entry) && !entry.gone ? { ...entry, facts: facts.get(entry.id) ?? NOTHING } : entry,
  );
}
