import { readFileSync } from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { type BatchModel, createBatchModel, type ModelName } from '@whatssettled/explain';
import { z } from 'zod';

export const judgementSchema = z.strictObject({
  holds: z.enum(['registry', 'claims', 'checks', 'single', 'other']),
  summary: z.string(),
  stable_ids: z.boolean(),
  status_words: z.boolean(),
  machine_format: z.boolean(),
  independent: z.boolean(),
});
export type Judgement = z.infer<typeof judgementSchema>;

export interface JudgeRequest {
  readonly id: string;
  readonly user: string;
}

export const JUDGE_MODEL: ModelName = 'claude-opus-5-6';
export const JUDGE_MAX_OUTPUT = 3_000;
export const JUDGE_PROMPT = readFileSync(
  new URL('../../prompts/source-judge.md', import.meta.url),
  'utf8',
);
const FORMAT = zodOutputFormat(judgementSchema);

export function toBatchRequest(
  request: JudgeRequest,
): Anthropic.Messages.BatchCreateParams.Request {
  return {
    custom_id: request.id,
    params: {
      model: JUDGE_MODEL,
      max_tokens: JUDGE_MAX_OUTPUT,
      system: JUDGE_PROMPT,
      messages: [{ role: 'user', content: request.user }],
      output_config: { effort: 'low', format: { type: FORMAT.type, schema: FORMAT.schema } },
    },
  };
}

/** Reads the keys from the variables that `KEYS` names. */
export function createJudge(): BatchModel<JudgeRequest> {
  return createBatchModel(toBatchRequest);
}

/** The scorecard of SPEC 4.2: two points each. Every candidate changed within a year. */
export function scoreOf(judgement: Judgement): number {
  const { stable_ids, status_words, machine_format, independent } = judgement;
  return 2 + 2 * [stable_ids, status_words, machine_format, independent].filter(Boolean).length;
}

/** Whether it holds what we need, and enough of it is in order. */
export function isWorthAdding(judgement: Judgement): boolean {
  return !['single', 'other'].includes(judgement.holds) && scoreOf(judgement) >= 7;
}
