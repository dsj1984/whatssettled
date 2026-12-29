import { type Context, type Env, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';

// Answers AI agents over the Model Context Protocol. No sessions and no streams, so a few dozen
// lines do and no SDK is needed. See ADR 0017.
// https://modelcontextprotocol.io/specification/2026-07-28

const MODERN = '2026-07-28';
/** Clients of these begin with `initialize` and send no version with each request's `_meta`. */
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;
const SUPPORTED = [MODERN, ...LEGACY];
const META = 'io.modelcontextprotocol/';
const HOUR = 3_600_000;
const MAX_BODY = 64 * 1024;

export type JsonObject = Record<string, unknown>;

/** A failure that the model can put right, so it is an answer and not an error of the protocol. */
export class ToolError extends Error {}

export interface Tool<E extends Env> {
  title: string;
  description: string;
  /** JSON Schema of each argument. */
  properties: JsonObject;
  required: readonly string[];
  /** Whether it only reads. Clients ask their user before a tool that does more. */
  readOnly: boolean;
  run: (c: Context<E>, args: JsonObject) => Promise<string>;
}

export interface McpOptions<E extends Env> {
  server: { name: string; title: string; version: string };
  instructions: string;
  tools: Readonly<Record<string, Tool<E>>>;
  isOverLimit: (c: Context<E>) => Promise<boolean>;
  /** Such as `20 requests in 10 seconds`. */
  limit: string;
  /** Where a person who opens the address in a browser can read about it. */
  about: string;
  /** Whether every caller is told the same, so that caches on the way may keep it. */
  cacheScope: 'public' | 'private';
}

class RpcError extends Error {
  readonly code: number;
  readonly status: 200 | 400 | 404;
  readonly data: JsonObject | undefined;
  constructor(code: number, message: string, status: 200 | 400 | 404 = 400, data?: JsonObject) {
    super(message);
    this.code = code;
    this.status = status;
    this.data = data;
  }
}
const INVALID_REQUEST = -32600;
const NO_SUCH_METHOD = -32601;
const INVALID_PARAMS = -32602;
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_VERSION = -32022;

export const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Headers can only hold ASCII, so other values come encoded. */
function decodeHeader(value: string | undefined): string | undefined {
  const encoded = /^=\?base64\?(.*)\?=$/.exec(value ?? '')?.[1];
  if (encoded === undefined) return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

/** Every request says its version, in the body and again in headers that have to agree. */
function checkModern(c: Context, method: string, params: JsonObject, meta: JsonObject): void {
  const version = meta[`${META}protocolVersion`];
  const pairs: [header: string, given: string | undefined, wanted: unknown][] = [
    ['MCP-Protocol-Version', c.req.header('MCP-Protocol-Version'), version],
    ['Mcp-Method', c.req.header('Mcp-Method'), method],
  ];
  if (method === 'tools/call') {
    pairs.push(['Mcp-Name', decodeHeader(c.req.header('Mcp-Name')), params.name]);
  }
  for (const [header, given, wanted] of pairs) {
    if (given !== wanted) {
      throw new RpcError(HEADER_MISMATCH, `Header mismatch: ${header} does not match the body`);
    }
  }
  if (version !== MODERN) throw unsupported(version);
  if (!isObject(meta[`${META}clientCapabilities`])) {
    throw new RpcError(INVALID_PARAMS, `_meta needs ${META}clientCapabilities`);
  }
}

const unsupported = (requested: unknown) =>
  new RpcError(UNSUPPORTED_VERSION, 'Unsupported protocol version', 400, {
    supported: SUPPORTED,
    requested,
  });

function failed(id: unknown, code: number, message: string, data?: JsonObject) {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data && { data }) } };
}

/** A handler for `POST` at one address. */
export function mcpEndpoint<E extends Env>(path: string, options: McpOptions<E>): Hono<E> {
  const { server, instructions, tools, isOverLimit, limit, about, cacheScope } = options;
  const list = Object.entries(tools).map(
    ([name, { title, description, properties, required, readOnly }]) => ({
      name,
      title,
      description,
      inputSchema: { type: 'object', properties, required, additionalProperties: false },
      annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: false },
    }),
  );

  async function call(c: Context<E>, { name, arguments: args = {} }: JsonObject) {
    const tool = typeof name === 'string' && Object.hasOwn(tools, name) ? tools[name] : undefined;
    if (!tool) throw new RpcError(INVALID_PARAMS, `Unknown tool: ${String(name)}`, 200);
    if (!isObject(args)) throw new RpcError(INVALID_PARAMS, 'arguments is an object', 200);
    try {
      return { content: [{ type: 'text', text: await tool.run(c, args) }], isError: false };
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      return { content: [{ type: 'text', text: error.message }], isError: true };
    }
  }

  async function answerModern(c: Context<E>, method: string, params: JsonObject) {
    const lasting = { ttlMs: HOUR, cacheScope };
    const result =
      method === 'server/discover'
        ? {
            supportedVersions: SUPPORTED,
            capabilities: { tools: {} },
            instructions,
            ...lasting,
          }
        : method === 'tools/list'
          ? { tools: list, ...lasting }
          : method === 'tools/call'
            ? await call(c, params)
            : null;
    if (!result) throw new RpcError(NO_SUCH_METHOD, `Method not found: ${method}`, 404);
    return { resultType: 'complete', ...result, _meta: { [`${META}serverInfo`]: server } };
  }

  async function answerLegacy(c: Context<E>, method: string, params: JsonObject) {
    if (method === 'initialize') {
      const wanted = LEGACY.find((version) => version === params.protocolVersion);
      return {
        protocolVersion: wanted ?? LEGACY[0],
        capabilities: { tools: {} },
        serverInfo: server,
        instructions,
      };
    }
    const version = c.req.header('MCP-Protocol-Version');
    if (version && !LEGACY.some((known) => known === version)) {
      // A client of the new protocol that forgot to say so in the body.
      if (version === MODERN) {
        throw new RpcError(HEADER_MISMATCH, 'Header mismatch: _meta has no protocol version');
      }
      throw unsupported(version);
    }
    if (method === 'ping') return {};
    if (method === 'tools/list') return { tools: list };
    if (method === 'tools/call') return call(c, params);
    throw new RpcError(NO_SUCH_METHOD, `Method not found: ${method}`, 200);
  }

  const mcp = new Hono<E>();
  mcp.post(
    path,
    bodyLimit({
      maxSize: MAX_BODY,
      onError: (c) => c.json(failed(null, INVALID_REQUEST, 'The request is too large'), 413),
    }),
    async (context) => {
      // Hono cannot see that a handler of Hono<E> is given a Context<E> while E is open.
      const c = context as unknown as Context<E>;
      c.header('Cache-Control', 'no-store');
      if (await isOverLimit(c)) {
        c.header('Retry-After', '10');
        return c.json(failed(null, -32000, `The limit is ${limit}`), 429);
      }
      const message: unknown = await c.req.json().catch(() => undefined);
      if (message === undefined) return c.json(failed(null, -32700, 'This is not JSON'), 400);
      if (!isObject(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
        return c.json(failed(null, INVALID_REQUEST, 'Send one JSON-RPC 2.0 request'), 400);
      }
      const { id, method, params = {} } = message;
      // Nothing that a client may notify us of changes anything here.
      if (id === undefined) return c.body(null, 202);
      if (typeof id !== 'string' && !Number.isInteger(id)) {
        return c.json(failed(null, INVALID_REQUEST, 'id is a text or a whole number'), 400);
      }
      try {
        if (!isObject(params)) throw new RpcError(INVALID_PARAMS, 'params is an object');
        const meta = isObject(params._meta) ? params._meta : {};
        const isModern = meta[`${META}protocolVersion`] !== undefined;
        if (isModern) checkModern(c, method, params, meta);
        const result = await (isModern ? answerModern : answerLegacy)(c, method, params);
        return c.json({ jsonrpc: '2.0', id, result });
      } catch (error) {
        if (error instanceof RpcError) {
          return c.json(failed(id, error.code, error.message, error.data), error.status);
        }
        console.error(error);
        return c.json(failed(id, -32603, 'Something went wrong on our side'), 500);
      }
    },
  );

  // There is no stream to open and no session to end.
  mcp.all(path, (c) =>
    c.text(`This address is for AI agents. See ${about}\n`, 405, { Allow: 'POST' }),
  );
  return mcp;
}
