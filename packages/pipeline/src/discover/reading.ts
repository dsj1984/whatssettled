import { readFileSync } from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { shortHash } from '@whatssettled/core';
import { type BatchModel, createBatchModel, type ModelName } from '@whatssettled/explain';
import { z } from 'zod';

/** From the strongest to the weakest. The prompts explain them in this order. */
const VERDICTS = ['settles', 'partial', 'about', 'mentions', 'different'] as const;

export const readingSchema = z.strictObject({
  verdict: z.enum(VERDICTS),
  statement_ids: z.array(z.string()),
  conditional: z.boolean(),
  quote: z.string(),
});
export type Reading = z.infer<typeof readingSchema>;

export interface ReadRequest {
  readonly id: string;
  readonly stage: 'read' | 'check';
  readonly user: string;
}

export const READER_MODEL: ModelName = 'claude-opus-5-6';
/** Room for thinking and the short answer. */
export const READER_MAX_OUTPUT = 4_000;

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}
export const READER_PROMPTS = { read: load('paper-read'), check: load('paper-check') };

/** Stored with each reading, together with the prompts it was made with. */
export const READ_BY = `${READER_MODEL} paper-${shortHash(READER_PROMPTS.read + READER_PROMPTS.check).slice(0, 8)}`;

const FORMAT = zodOutputFormat(readingSchema);

export function toBatchRequest(request: ReadRequest): Anthropic.Messages.BatchCreateParams.Request {
  return {
    custom_id: request.id,
    params: {
      model: READER_MODEL,
      max_tokens: READER_MAX_OUTPUT,
      system: READER_PROMPTS[request.stage],
      messages: [{ role: 'user', content: request.user }],
      output_config: { effort: 'low', format: { type: FORMAT.type, schema: FORMAT.schema } },
    },
  };
}

/** Reads the keys from the variables that `KEYS` names. */
export function createPaperReader(): BatchModel<ReadRequest> {
  return createBatchModel(toBatchRequest);
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Null unless the quote stands in the title or the abstract, word for word. */
export function findQuote(
  quote: string,
  paper: { readonly title: string; readonly abstract: string },
): string | null {
  const wanted = oneLine(quote);
  if (wanted === '') return null;
  return [paper.title, paper.abstract].some((text) => oneLine(text).includes(wanted))
    ? wanted
    : null;
}

/** Two readers have to agree, so of two readings the weaker one counts. */
export function weaker(first: Reading, second: Reading): Reading {
  const both = first.statement_ids.filter((id) => second.statement_ids.includes(id));
  const rank = (reading: Reading) => VERDICTS.indexOf(reading.verdict);
  const { verdict, quote } = rank(second) >= rank(first) ? second : first;
  return {
    // It settles something, but the readers do not agree on what.
    verdict: verdict === 'settles' && both.length === 0 ? 'partial' : verdict,
    statement_ids: verdict === 'settles' ? both : [],
    conditional: first.conditional || second.conditional,
    quote,
  };
}
