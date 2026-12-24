import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { MAX_OUTPUT_TOKENS, MODEL, NO_USAGE, type Usage } from './money.ts';
import { checkSchema, draftSchema } from './schema.ts';

export interface ModelRequest {
  /** Letters, digits, hyphens and underscores. Results come back under it, in any order. */
  readonly id: string;
  readonly stage: 'draft' | 'check';
  readonly system: string;
  readonly user: string;
}

export interface ModelReply {
  /** Null when there is no usable answer; `reason` says why. */
  readonly json: unknown;
  readonly reason: string | null;
  readonly usage: Usage;
}

export interface BatchModel {
  submit(requests: readonly ModelRequest[]): Promise<string>;
  /** Null while the batch is still running. */
  collect(batchId: string): Promise<ReadonlyMap<string, ModelReply> | null>;
}

/** The request was turned down, so nothing ran and nothing is owed. */
export class BatchRejected extends Error {
  override readonly name = 'BatchRejected';
}

const FORMATS = { draft: zodOutputFormat(draftSchema), check: zodOutputFormat(checkSchema) };

export function toBatchRequest(
  request: ModelRequest,
): Anthropic.Messages.BatchCreateParams.Request {
  const { type, schema } = FORMATS[request.stage];
  return {
    custom_id: request.id,
    params: {
      model: MODEL,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: request.system,
      messages: [{ role: 'user', content: request.user }],
      output_config: { effort: 'medium', format: { type, schema } },
    },
  };
}

export function readMessage(message: Anthropic.Message): ModelReply {
  const { usage } = message;
  const spent: Usage = {
    // Nothing is cached, so these should be zero. Counted in full if they are not.
    input_tokens:
      usage.input_tokens +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0),
    output_tokens: usage.output_tokens,
  };
  // A refusal, a cut-off or `schema_enforcement_failed` can leave JSON that parses but is not whole.
  if (message.stop_reason !== 'end_turn') {
    return { json: null, reason: `stopped with ${message.stop_reason}`, usage: spent };
  }
  const text = message.content.findLast((block) => block.type === 'text')?.text ?? '';
  try {
    return { json: JSON.parse(text), reason: null, usage: spent };
  } catch {
    return { json: null, reason: 'the reply was not JSON', usage: spent };
  }
}

/** Reads the key from ANTHROPIC_API_KEY. */
export function createAnthropicModel(client = new Anthropic()): BatchModel {
  return {
    async submit(requests) {
      try {
        const batch = await client.messages.batches.create({
          requests: requests.map(toBatchRequest),
        });
        return batch.id;
      } catch (cause) {
        const { status } = cause instanceof Anthropic.APIError ? cause : { status: undefined };
        if (status !== undefined && status < 500) {
          throw new BatchRejected(`The API turned the batch down (HTTP ${status})`, { cause });
        }
        throw cause;
      }
    },

    async collect(batchId) {
      const batch = await client.messages.batches.retrieve(batchId);
      if (batch.processing_status !== 'ended') return null;
      const replies = new Map<string, ModelReply>();
      for await (const { custom_id, result } of await client.messages.batches.results(batchId)) {
        replies.set(
          custom_id,
          result.type === 'succeeded'
            ? readMessage(result.message)
            : { json: null, reason: failureOf(result), usage: NO_USAGE },
        );
      }
      return replies;
    },
  };
}

function failureOf(result: Anthropic.Messages.MessageBatchResult): string {
  return result.type === 'errored' ? `failed: ${result.error.error.message}` : result.type;
}
