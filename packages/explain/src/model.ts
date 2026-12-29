import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { findingCheckSchema, findingSchema } from './answers/schema.ts';
import { checkableSchema, screenSchema } from './checkable/schema.ts';
import { exactDraftSchema } from './exact/schema.ts';
import {
  costOf,
  KEY,
  MAX_OUTPUT_TOKENS,
  MODEL,
  type ModelName,
  NO_USAGE,
  pricedAs,
  regionFactor,
  SEARCH_USD,
  type Usage,
} from './money.ts';
import { outcomeCheckSchema, outcomeDraftSchema } from './outcomes/schema.ts';
import { partCheckSchema, partDraftSchema } from './parts/schema.ts';
import { questionCheckSchema, questionDraftSchema } from './questions/schema.ts';
import { checkSchema, draftSchema, posedDraftSchema } from './schema.ts';

/** Which model answers, how hard it thinks, and how long its reply may be. */
export interface ModelSettings {
  readonly model: ModelName;
  readonly effort: 'low' | 'medium' | 'high';
  readonly maxOutputTokens: number;
}

const FOR_EXPLANATIONS: ModelSettings = {
  model: MODEL,
  effort: 'medium',
  maxOutputTokens: MAX_OUTPUT_TOKENS,
};

export interface ModelRequest {
  /** Letters, digits, hyphens and underscores. Results come back under it, in any order. */
  readonly id: string;
  readonly stage: keyof typeof FORMATS;
  /** Left out for explanations. */
  readonly settings?: ModelSettings;
  readonly system: string;
  readonly user: string;
}

export interface ModelReply {
  /** Null when there is no usable answer; `reason` says why. */
  readonly json: unknown;
  readonly reason: string | null;
  readonly usage: Usage;
  readonly usd: number;
  /** Where the provider says it ran. It can change the price. */
  readonly region?: string | undefined;
  /** The pages it opened and the passages it cites, for replies that used the web. */
  readonly read?: readonly { readonly url: string; readonly text: string }[];
}

export interface BatchModel<R = ModelRequest> {
  submit(requests: readonly R[]): Promise<string>;
  /** Null while the batch is still running. */
  collect(batchId: string): Promise<ReadonlyMap<string, ModelReply> | null>;
  /** Whether there is a key. Left out, there is one. */
  readonly hasKey?: boolean;
}

/** The request was turned down, so nothing ran and nothing is owed. */
export class BatchRejected extends Error {
  override readonly name = 'BatchRejected';
}

const FORMATS = {
  draft: zodOutputFormat(draftSchema),
  'posed-draft': zodOutputFormat(posedDraftSchema),
  check: zodOutputFormat(checkSchema),
  exact: zodOutputFormat(exactDraftSchema),
  'exact-check': zodOutputFormat(checkSchema),
  question: zodOutputFormat(questionDraftSchema),
  'question-check': zodOutputFormat(questionCheckSchema),
  'checkable-screen': zodOutputFormat(screenSchema),
  checkable: zodOutputFormat(checkableSchema),
  answers: zodOutputFormat(findingSchema),
  'answers-check': zodOutputFormat(findingCheckSchema),
  outcome: zodOutputFormat(outcomeDraftSchema),
  'outcome-check': zodOutputFormat(outcomeCheckSchema),
  part: zodOutputFormat(partDraftSchema),
  'part-check': zodOutputFormat(partCheckSchema),
};

export function toBatchRequest(
  request: ModelRequest,
): Anthropic.Messages.BatchCreateParams.Request {
  const { type, schema } = FORMATS[request.stage];
  const { model, effort, maxOutputTokens } = request.settings ?? FOR_EXPLANATIONS;
  return {
    custom_id: request.id,
    params: {
      model,
      max_tokens: maxOutputTokens,
      system: request.system,
      messages: [{ role: 'user', content: request.user }],
      output_config: { effort, format: { type, schema } },
    },
  };
}

/**
 * The JSON of the reply. A reply that used a tool can put remarks before it, and comes in
 * several pieces when it cites what it read.
 */
function answerIn({ content }: Anthropic.Message): string {
  const lastTool = content.findLastIndex((block) => block.type.endsWith('_tool_result'));
  const text = content
    .slice(lastTool + 1)
    .flatMap((block) => (block.type === 'text' ? block.text : []))
    .join('');
  return lastTool < 0 ? text : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
}

function pagesIn({ content }: Anthropic.Message): { url: string; text: string }[] {
  return content.flatMap((block) => {
    if (block.type === 'web_fetch_tool_result' && block.content.type === 'web_fetch_result') {
      const { url, content: page } = block.content;
      return page.source.type === 'text' ? [{ url, text: page.source.data }] : [];
    }
    if (block.type !== 'text') return [];
    return (block.citations ?? []).flatMap((each) =>
      each.type === 'web_search_result_location' ? [{ url: each.url, text: each.cited_text }] : [],
    );
  });
}

export function readMessage(message: Anthropic.Message): ModelReply {
  const { usage } = message;
  const read = pagesIn(message);
  const spent: Usage = {
    // Nothing is cached, so these should be zero. Counted in full if they are not.
    input_tokens:
      usage.input_tokens +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0),
    output_tokens: usage.output_tokens,
  };
  const region = usage.inference_geo ?? undefined;
  const searches = usage.server_tool_use?.web_search_requests ?? 0;
  const usd = costOf(spent, pricedAs(message.model)) * regionFactor(region) + searches * SEARCH_USD;
  // A refusal, a cut-off or `schema_enforcement_failed` can leave JSON that parses but is not whole.
  if (message.stop_reason !== 'end_turn') {
    return { json: null, reason: `stopped with ${message.stop_reason}`, usage: spent, usd, region };
  }
  try {
    const json = JSON.parse(answerIn(message));
    return { json, reason: null, usage: spent, usd, region, ...(read.length > 0 && { read }) };
  } catch {
    return { json: null, reason: 'the reply was not JSON', usage: spent, usd, region };
  }
}

/** Reads the key from the variable that `KEY` names, as every client here does. */
export function createAnthropicModel(client?: Anthropic): BatchModel {
  return createBatchModel(toBatchRequest, client);
}

/** Whether the key is set. */
export function holdsKey(): boolean {
  return Boolean(process.env[KEY]);
}

/** For another kind of request. `toRequest` sets the `custom_id` that its answer comes back under. */
export function createBatchModel<R>(
  toRequest: (request: R) => Anthropic.Messages.BatchCreateParams.Request,
  given?: Anthropic,
): BatchModel<R> {
  // Made when first needed, because it cannot be made without a key.
  let made = given;
  const client = () => {
    made ??= new Anthropic({ apiKey: process.env[KEY] });
    return made;
  };
  return {
    hasKey: given !== undefined || holdsKey(),

    async submit(requests) {
      try {
        const batch = await client().messages.batches.create({
          requests: requests.map(toRequest),
        });
        return batch.id;
      } catch (cause) {
        if (cause instanceof Anthropic.APIError && cause.status < 500) {
          throw new BatchRejected(`The API turned the batch down: ${cause.message}`, { cause });
        }
        throw cause;
      }
    },

    async collect(batchId) {
      const batch = await client().messages.batches.retrieve(batchId);
      if (batch.processing_status !== 'ended') return null;
      const replies = new Map<string, ModelReply>();
      for await (const { custom_id, result } of await client().messages.batches.results(batchId)) {
        replies.set(
          custom_id,
          result.type === 'succeeded'
            ? readMessage(result.message)
            : { json: null, reason: failureOf(result), usage: NO_USAGE, usd: 0 },
        );
      }
      return replies;
    },
  };
}

function failureOf(result: Anthropic.Messages.MessageBatchResult): string {
  return result.type === 'errored' ? `failed: ${result.error.error.message}` : result.type;
}
