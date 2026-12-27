import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { BatchRejected, createAnthropicModel, readMessage, toBatchRequest } from './model.ts';
import { spentInMonth, worstCost } from './money.ts';

function message(fields: Partial<Anthropic.Message>): Anthropic.Message {
  return {
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: '{"issues":[]}', citations: null }],
    usage: { input_tokens: 10, output_tokens: 20 },
    ...fields,
  } as Anthropic.Message;
}

describe('toBatchRequest', () => {
  it('asks for JSON in our shape and survives being sent', () => {
    const request = toBatchRequest({ id: 'P1-draft-1', stage: 'draft', system: 's', user: 'u' });
    expect(request.custom_id).toMatch(/^[\w-]{1,64}$/);
    const { params } = JSON.parse(JSON.stringify(request)) as typeof request;
    expect(params.output_config).toMatchObject({
      effort: 'medium',
      format: {
        type: 'json_schema',
        schema: { type: 'object', additionalProperties: false, required: expect.any(Array) },
      },
    });
    // The API rejects these for this model.
    expect(params).not.toHaveProperty('thinking');
    expect(params).not.toHaveProperty('temperature');
  });
});

describe('readMessage', () => {
  it('reads the answer', () => {
    expect(readMessage(message({}))).toEqual({
      json: { issues: [] },
      reason: null,
      usage: { input_tokens: 10, output_tokens: 20 },
      usd: 0.00022,
    });
  });

  it.each(['refusal', 'max_tokens', 'schema_enforcement_failed'])(
    'discards the text after %s but still counts its cost',
    (stop_reason) => {
      const reply = readMessage(message({ stop_reason: stop_reason as Anthropic.StopReason }));
      expect(reply.json).toBeNull();
      expect(reply.reason).toContain(stop_reason);
      expect(reply.usage.output_tokens).toBe(20);
    },
  );

  it('finds the answer after a search, in pieces and after a remark, and counts the search', () => {
    const text = (part: string) => ({ type: 'text', text: part, citations: null });
    const content = [
      text('I will search {first}.'),
      { type: 'web_search_tool_result', tool_use_id: 'a', content: [] },
      text('Here it is: {"news":'),
      text('false}'),
    ] as unknown as Anthropic.ContentBlock[];
    const server_tool_use = { web_search_requests: 2, web_fetch_requests: 0 };
    const usage = { input_tokens: 10, output_tokens: 20, server_tool_use } as Anthropic.Usage;
    const reply = readMessage(message({ content, usage }));
    expect(reply.json).toEqual({ news: false });
    expect(reply.usd).toBeCloseTo(0.02022);
  });

  it('uses the price of the model that answered', () => {
    const usd = (model: string) => readMessage(message({ model })).usd;
    expect(usd('claude-haiku-5-5')).toBeCloseTo(0.0000055);
    expect(usd('a-model-we-do-not-know')).toBe(usd('claude-opus-5-6'));
  });

  it('counts the surcharge for work kept in the US', () => {
    const usage = { input_tokens: 10, output_tokens: 20, inference_geo: 'us' };
    const reply = readMessage(message({ usage: usage as Anthropic.Usage }));
    expect(reply.usd).toBeCloseTo(0.000242, 9);
    expect(reply.region).toBe('us');
  });

  it('copes with an empty or broken reply', () => {
    expect(readMessage(message({ content: [] })).reason).toBe('the reply was not JSON');
  });
});

describe('money', () => {
  it('assumes the longest reply before a request is sent', () => {
    expect(worstCost('')).toBeGreaterThan(0.16);
  });

  it('counts promised money in the month it was promised', () => {
    const charge = { submitted_at: '2026-12-31T23:59:00Z', reserved_usd: 2, settled: null };
    expect(spentInMonth([charge], new Date('2026-12-31T23:59:30Z'))).toBe(2);
    expect(spentInMonth([charge], new Date('2027-01-01T00:00:00Z'))).toBe(0);
    expect(
      spentInMonth([{ ...charge, settled: { usd: 1 } }], new Date('2026-12-31T00:00:00Z')),
    ).toBe(1);
  });
});

describe('createAnthropicModel', () => {
  const request = { id: 'P1-check-1', stage: 'check', system: 's', user: 'u' } as const;
  const URL_ROOT = 'https://api.anthropic.com/v1/messages/batches';

  /** The real SDK, with the network replaced. */
  function modelFor(replies: Record<string, () => Response>) {
    const fetch = async (url: unknown, init?: { method?: string }) =>
      replies[`${init?.method?.toUpperCase() ?? 'GET'} ${String(url).split('?')[0]}`]?.() ??
      new Response('{}', { status: 404 });
    return createAnthropicModel(
      new Anthropic({ apiKey: 'test', baseURL: 'https://api.anthropic.com', fetch, maxRetries: 0 }),
    );
  }
  const batch = (processing_status: string) => () =>
    Response.json({
      id: 'b1',
      type: 'message_batch',
      processing_status,
      results_url: `${URL_ROOT}/b1/results`,
    });

  it('sends a batch and reads its results by ID', async () => {
    const lines = [
      { custom_id: 'P2-check-1', result: { type: 'expired' } },
      { custom_id: 'P1-check-1', result: { type: 'succeeded', message: message({}) } },
    ];
    const model = modelFor({
      [`POST ${URL_ROOT}`]: batch('in_progress'),
      [`GET ${URL_ROOT}/b1`]: batch('ended'),
      [`GET ${URL_ROOT}/b1/results`]: () =>
        new Response(lines.map((line) => `${JSON.stringify(line)}\n`).join('')),
    });
    expect(await model.submit([request], 'usual')).toBe('b1');
    const replies = await model.collect('b1', 'usual');
    expect(replies?.get('P1-check-1')?.json).toEqual({ issues: [] });
    expect(replies?.get('P2-check-1')).toMatchObject({ json: null, reason: 'expired' });
  });

  it('says when a batch is still running', async () => {
    expect(
      await modelFor({ [`GET ${URL_ROOT}/b1`]: batch('in_progress') }).collect('b1', 'usual'),
    ).toBeNull();
  });

  it('tells a refused batch from one that may have started', async () => {
    const failing = (status: number) =>
      modelFor({ [`POST ${URL_ROOT}`]: () => Response.json({ type: 'error' }, { status }) });
    await expect(failing(401).submit([request], 'usual')).rejects.toThrow(BatchRejected);
    await expect(failing(500).submit([request], 'usual')).rejects.not.toThrow(BatchRejected);
  });

  it('repeats why the API refused a batch', async () => {
    const error = { type: 'invalid_request_error', message: 'The usage limit is reached' };
    const model = modelFor({
      [`POST ${URL_ROOT}`]: () => Response.json({ type: 'error', error }, { status: 400 }),
    });
    await expect(model.submit([request], 'usual')).rejects.toThrow(
      /400 .*The usage limit is reached/,
    );
  });
});
