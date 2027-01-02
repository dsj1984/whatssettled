import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCatalogFiles } from '../explore/build.ts';
import { catalogEntries, fieldCounts } from '../lib/lists.ts';
import { states } from '../lib/testing.ts';
import { createWorker } from '../worker/worker.ts';
import { buildApiFiles } from './build.ts';

const fields = fieldCounts(states).map(({ count, ...field }) => field);
const files = new Map<string, string | Uint8Array>([
  ...[...buildApiFiles(states, () => null, 'code')].map(
    ([name, file]) => [`/data/api/${name}`, file] as const,
  ),
  ...buildCatalogFiles(catalogEntries(states, fields), fields),
]);
const limit = vi.fn(async () => ({ success: true }));
const env = {
  ASSETS: {
    fetch: async (input: RequestInfo | URL) => {
      const file = files.get(new URL(String(input)).pathname);
      if (file === undefined) return new Response(null, { status: 404 });
      return new Response(typeof file === 'string' ? file : Buffer.from(file));
    },
  },
  API_LIMIT: { limit },
};
const app = createWorker(async () => new Response());

const send = (body: unknown, headers: Record<string, string> = {}, method = 'POST') =>
  app.request(
    'https://example.org/mcp',
    {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    },
    env,
  );

const VERSION = '2026-07-28';
const request = (method: string, params: object = {}, id: unknown = 1) => ({
  jsonrpc: '2.0',
  id,
  method,
  params,
});

/** As a client of the current protocol sends it. */
function modern(method: string, params: { name?: string; arguments?: object } = {}, headers = {}) {
  return send(
    request(method, {
      ...params,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': VERSION,
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    }),
    {
      'MCP-Protocol-Version': VERSION,
      'Mcp-Method': method,
      ...(params.name && { 'Mcp-Name': params.name }),
      ...headers,
    },
  );
}

async function use(name: string, args: object) {
  const response = await modern('tools/call', { name, arguments: args });
  expect(response.status).toBe(200);
  const { result } = (await response.json()) as {
    result: { isError: boolean; content: [{ type: string; text: string }] };
  };
  return { isError: result.isError, text: result.content[0].text };
}

beforeEach(() => limit.mockClear());

describe('the current protocol', () => {
  it('says what it can do', async () => {
    const body = await (await modern('server/discover')).json();
    expect(body).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      result: {
        resultType: 'complete',
        supportedVersions: [VERSION, '2025-11-25', '2025-06-18', '2025-03-26'],
        capabilities: { tools: {} },
        cacheScope: 'public',
        _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'whatssettled' } },
      },
    });
  });

  it('refuses headers that do not match the body', async () => {
    for (const headers of [
      { 'Mcp-Method': 'tools/call' },
      { 'MCP-Protocol-Version': '2025-11-25' },
    ]) {
      const response = await modern('tools/list', {}, headers);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: -32020 } });
    }
    const other = await modern(
      'tools/call',
      { name: 'get_problem', arguments: { id: 'P903' } },
      { 'Mcp-Name': 'get_status' },
    );
    expect(other.status).toBe(400);
  });

  it('reads a name that came encoded', async () => {
    const response = await modern(
      'tools/call',
      { name: 'get_problem', arguments: { id: 'P903' } },
      { 'Mcp-Name': `=?base64?${btoa('get_problem')}?=` },
    );
    expect(response.status).toBe(200);
  });

  it('names the versions it knows when asked for another', async () => {
    const response = await send(
      request('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } }),
      { 'MCP-Protocol-Version': '2099-01-01', 'Mcp-Method': 'tools/list' },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: -32022, data: { requested: '2099-01-01' } },
    });
  });

  it('answers 404 for a method it does not have', async () => {
    const response = await modern('prompts/list');
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: -32601 } });
  });
});

describe('earlier protocols', () => {
  it('begin with initialize, and get the version they ask for', async () => {
    const ask = async (protocolVersion: string) =>
      (await send(request('initialize', { protocolVersion }))).json();
    expect(await ask('2025-06-18')).toMatchObject({ result: { protocolVersion: '2025-06-18' } });
    expect(await ask('1999-01-01')).toMatchObject({ result: { protocolVersion: '2025-11-25' } });
  });

  it('list and call the same tools', async () => {
    const headers = { 'MCP-Protocol-Version': '2025-11-25' };
    const list = (await (await send(request('tools/list'), headers)).json()) as {
      result: { tools: { name: string }[] };
    };
    expect(list.result.tools.map(({ name }) => name)).toEqual([
      'search_problems',
      'get_status',
      'get_problem',
      'list_fields',
      'list_changes',
    ]);
    const call = request('tools/call', { name: 'get_problem', arguments: { id: 'P903' } });
    expect(await (await send(call, headers)).json()).toMatchObject({ result: { isError: false } });
    expect(await (await send(request('ping'), headers)).json()).toMatchObject({ result: {} });
  });

  it('get no answer to a notification', async () => {
    const response = await send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(response.status).toBe(202);
    expect(await response.text()).toBe('');
  });
});

describe('tools', () => {
  it('find a problem and give its status and address', async () => {
    const title = states.problems.get('P903')?.title ?? '';
    const { text } = await use('search_problems', { query: title });
    const [first] = JSON.parse(text).problems;
    expect(first).toMatchObject({ id: 'P903', title, status: 'Open' });
    expect(first.url).toMatch(/^https:\/\/whatssettled\.com\/p\/P903/);
  });

  it('do not say that something is open because nothing was found', async () => {
    const answer = JSON.parse((await use('search_problems', { query: 'qqqzzz xxyyzz' })).text);
    expect(answer).toMatchObject({ total: 0, problems: [] });
    expect(answer.note).toContain('does not mean that it is open');
  });

  it('give what the API gives, its errors included', async () => {
    const problem = JSON.parse((await use('get_problem', { id: 'P903' })).text);
    expect(problem.id).toBe('P903');
    const status = JSON.parse((await use('get_status', { ref: 'Example.unclaimed' })).text);
    expect(status.match.statement).toBe('S903');
    expect(JSON.parse((await use('list_changes', { limit: 1 })).text).items).toBeInstanceOf(Array);
    const none = await use('get_status', { ref: 'nobody:0' });
    expect(none).toMatchObject({ isError: true });
    expect(JSON.parse(none.text).status).toBe(404);
  });

  it('list the fields first, and the subjects and sources of one on request', async () => {
    const all = JSON.parse((await use('list_fields', {})).text);
    expect(all.domains).toHaveLength(6);
    expect(all.fields.map(({ id }: { id: string }) => id)).toContain('mathematics');
    expect(all.fields.every(({ parent }: { parent: null }) => parent === null)).toBe(true);
    const one = JSON.parse((await use('list_fields', { field: 'mathematics' })).text);
    expect(one.field.sources[0]).toMatchObject({ id: expect.any(String) });
    expect(one.subjects.map(({ id }: { id: string }) => id)).toContain('mathematics/number-theory');
    expect(await use('list_fields', { field: 'astrology' })).toMatchObject({ isError: true });
  });

  it('say what is wrong with an argument', async () => {
    expect(await use('search_problems', {})).toMatchObject({ isError: true });
    expect(await use('search_problems', { query: 'x', limit: 1000 })).toEqual({
      isError: true,
      text: 'limit is a whole number from 1 to 25.',
    });
    expect((await use('get_problem', { id: '../status' })).isError).toBe(true);
  });

  it('are an error of the protocol when they do not exist', async () => {
    for (const name of ['drop_tables', 'constructor']) {
      const body = await (await modern('tools/call', { name })).json();
      expect(body, name).toMatchObject({ error: { code: -32602 } });
    }
  });
});

describe('the address', () => {
  it('refuses what is not a request', async () => {
    expect((await send('{')).status).toBe(400);
    expect((await send([request('ping')])).status).toBe(400);
    expect((await send({ jsonrpc: '2.0', id: null, method: 'ping' })).status).toBe(400);
    expect((await send(JSON.stringify({ a: 'x'.repeat(70_000) }))).status).toBe(413);
    const get = await send(null, {}, 'GET');
    expect(get.status).toBe(405);
    expect(get.headers.get('Allow')).toBe('POST');
  });

  it('counts each request once', async () => {
    const address = { 'CF-Connecting-IP': '192.0.2.1' };
    await modern('tools/call', { name: 'get_problem', arguments: { id: 'P903' } }, address);
    expect(limit).toHaveBeenCalledTimes(1);
    limit.mockResolvedValueOnce({ success: false });
    const response = await modern('tools/list', {}, address);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('10');
  });
});
