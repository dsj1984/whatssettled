import { z } from 'zod';
import { nameActor } from './actors.ts';
import type { FactsInput } from './facts.ts';

/**
 * Scores of AI models on public tests. The people who built a model report a score, and
 * somebody else runs the same test. The two come from different sources, so each saves
 * its half in one of the forms below, and `pnpm claims` compares them.
 */

/** The tests we follow. Each has one fixed set of questions, and one way to count. */
export const SCORE_TESTS = {
  'gpqa-diamond': {
    name: 'GPQA Diamond',
    about: '198 multiple-choice questions in biology, physics and chemistry',
    /** What guessing gets. */
    chance: 0.25,
  },
} as const;
const testId = z.enum(['gpqa-diamond']);
export type ScoreTest = z.output<typeof testId>;

/** Scores are shares between 0 and 1. */
const share = z.number().min(0).max(1);

export const reportedScoreSchema = z.object({
  test: testId,
  /** The name for readers. */
  model: z.string().min(1),
  /** The name that sources share. See `modelKey`. */
  model_key: z.string().min(1),
  organization: z.string().min(1),
  score: share,
  /** Where the people who built the model say so. */
  link: z.url({ protocol: /^https$/ }),
  reported_at: z.string().nullable(),
});
export type ReportedScore = z.output<typeof reportedScoreSchema>;

export const outsideScoreSchema = z.object({
  test: testId,
  model_key: z.string().min(1),
  runs: z
    .array(
      z.object({
        id: z.string(),
        /** How long the model may think, in the words of the source. Null when it has no such setting. */
        setting: z.string().nullable(),
        score: share,
        stderr: share,
        ran_at: z.iso.date().nullable(),
        link: z.url({ protocol: /^https$/ }),
      }),
    )
    .min(1),
});
export type OutsideScore = z.output<typeof outsideScoreSchema>;
export type OutsideRun = OutsideScore['runs'][number];

/**
 * The name of a model without what sources write in their own ways: capitals, dots, dashes
 * and the owner in front. A date in the name stays, because it tells two models apart.
 */
export function modelKey(name: string): string {
  return (name.split('/').at(-1) ?? name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** 0.8939 becomes "89.4%", and 0.9 becomes "90%". */
export function percent(score: number): string {
  return `${Number((score * 100).toFixed(1))}%`;
}

/** Words that mean a score came from several tries at each question, or with help. */
const OTHER_SETUP =
  /\bmaj\b|maj@|majority|consensus|\bvot(?:e|es|ing)\b|(?:multiple|parallel|several) (?:attempts|samples|passes|test-time)|best[- ]of|(?:two|multi|three)-pass|\bwith (?:tools|search|python)\b|not single/i;

/** Whether one try at each question, without tools, gave the score. True when nothing is said. */
export function isPlainSetup(notes: string | null | undefined): boolean {
  return !OTHER_SETUP.test(notes ?? '');
}

/** What a source says when it passes on a score that the makers of a model reported. */
export function reportedScoreFacts(reported: ReportedScore, spdx: string | null): FactsInput {
  const { test, model, model_key, organization, score, link, reported_at } = reported;
  const { name } = SCORE_TESTS[test];
  const maker = nameActor(organization, 'organization');
  const text = `${model} answers ${percent(score)} of the questions in ${name} correctly, as ${organization} reported.`;
  return {
    page: {
      key: `benchmark:${test}/${model_key}`,
      title: `${model} on the ${name} test`,
      label: 'The score',
      subfields: ['own:ai-tests'],
    },
    statements: [
      {
        key: 'score',
        role: 'main',
        label: 'The score',
        kind: 'natural',
        language: 'en',
        body: text,
        identity_text: text,
        lean_name: null,
        context_json: { basis: 'description' },
        license_spdx: spdx,
      },
    ],
    actors: [maker],
    claims: [
      {
        key: 'score',
        kind: 'result',
        title: `${model} scores ${percent(score)} on ${name}`,
        claimed_at: reported_at,
        not_shown: null,
        source_url: link,
        actor_ids: [maker.id],
      },
    ],
    evidence: [
      {
        key: 'report',
        claim_key: 'score',
        kind: 'web_page',
        url: link,
        version_ref: null,
        external_id: null,
        details_json: { test, score },
        stance: 'supports',
      },
    ],
    assertions: [
      {
        claim_key: 'score',
        dimension: 'claimed',
        value: 'asserted',
        actor_id: maker.id,
        method: 'reported',
        method_detail: null,
        evidence_key: 'report',
        source_url: link,
        asserted_at: reported_at,
      },
    ],
  };
}
