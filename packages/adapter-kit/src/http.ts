import { setTimeout as sleep } from 'node:timers/promises';
import { gunzipSync } from 'node:zlib';

export const USER_AGENT = 'whatssettled-bot (+https://whatssettled.com)';

const RETRY_DELAYS_MS = [5_000, 30_000, 120_000];
const LONGEST_RETRY_AFTER_MS = 10 * 60_000;
const TIMEOUT_MS = 60_000;
const MAX_BYTES = 64 * 1024 * 1024;

export class HttpError extends Error {
  override readonly name = 'HttpError';
  readonly status: number;
  readonly url: string;

  constructor(status: number, url: string) {
    super(`HTTP ${status} from ${url}`);
    this.status = status;
    this.url = url;
  }
}

/** An address led to a host that we did not ask for, so nothing was read. */
export class RedirectedAway extends Error {
  override readonly name = 'RedirectedAway';

  constructor(url: string, target: string) {
    super(`${url} redirected to another host: ${target}`);
  }
}

export interface HttpResponse {
  readonly status: number;
  readonly body: string;
  readonly etag: string | null;
  /** The next page, where the server names it in a `Link` header. */
  readonly next?: string | null;
}

export interface HttpClient {
  get(url: string, headers?: Record<string, string>): Promise<HttpResponse>;
}

export interface HttpClientOptions {
  readonly minIntervalMs: number;
  /** How long one answer may take, in milliseconds. A minute when not given. */
  readonly timeoutMs?: number | undefined;
  /** Other hosts that a redirect may lead to. */
  readonly alsoHosts?: readonly string[];
  readonly fetch?: typeof fetch;
  readonly sleep?: (ms: number) => Promise<unknown>;
  readonly now?: () => number;
  /** How long the client may be used, waits included. No limit when not given. */
  readonly budgetMs?: number;
}

/**
 * One client per source. It spaces requests out, retries what is worth
 * retrying, and accepts no redirect to a host that the source did not name.
 */
export function createHttpClient(options: HttpClientOptions): HttpClient {
  const doFetch = options.fetch ?? fetch;
  const wait = options.sleep ?? sleep;
  const now = options.now ?? Date.now;
  let nextAllowed = 0;
  const { budgetMs = Number.POSITIVE_INFINITY } = options;
  const deadline = now() + budgetMs;

  /** Fails at once when the wait would end too late, and not after it. */
  async function pause(ms: number): Promise<void> {
    if (now() + ms > deadline) {
      throw new Error(`The source needs more than ${Math.round(budgetMs / 60_000)} minutes`);
    }
    if (ms > 0) await wait(ms);
  }

  async function attempt(url: string, headers: Record<string, string>): Promise<Response> {
    await pause(Math.max(0, nextAllowed - now()));
    try {
      return await doFetch(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json, */*;q=0.5', ...headers },
        redirect: 'follow',
        signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
      });
    } finally {
      nextAllowed = now() + options.minIntervalMs;
    }
  }

  return {
    async get(url, headers = {}) {
      for (let tries = 0; ; tries += 1) {
        const backoff = RETRY_DELAYS_MS[tries];
        let retryAfter: number | null = null;
        let failure: unknown;
        try {
          const response = await attempt(url, headers);
          const host = new URL(response.url || url).host;
          if (host !== new URL(url).host && !options.alsoHosts?.includes(host)) {
            throw new RedirectedAway(url, response.url);
          }
          if (response.ok || response.status === 304) {
            return {
              status: response.status,
              body: await readBody(response, url),
              etag: response.headers.get('etag'),
              next: nextPage(response.headers.get('link'), url),
            };
          }
          await response.body?.cancel();
          const error = new HttpError(response.status, url);
          if (response.status !== 429 && response.status < 500) throw error;
          retryAfter = parseRetryAfter(response.headers.get('retry-after'), now());
          failure = error;
        } catch (error) {
          if (!isTransient(error)) throw error;
          failure = error;
        }
        if (backoff === undefined || (retryAfter ?? 0) > LONGEST_RETRY_AFTER_MS) throw failure;
        await pause(Math.max(backoff, retryAfter ?? 0));
      }
    },
  };
}

/** `<https://a.example/list?cursor=b>; rel="next"`, the way RFC 8288 writes it. */
function nextPage(link: string | null, url: string): string | null {
  const target = /<([^>]*)>\s*;[^,]*\brel="?next"?/.exec(link ?? '')?.[1];
  return target === undefined ? null : new URL(target, url).href;
}

/** `fetch` reports network failures as TypeError and timeouts as TimeoutError. */
function isTransient(error: unknown): boolean {
  return error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError');
}

export function parseRetryAfter(value: string | null, now: number): number | null {
  if (value === null) return null;
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

async function readBody(response: Response, url: string): Promise<string> {
  if (!response.body) return '';
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes > MAX_BYTES) throw new Error(`${url} sent more than ${MAX_BYTES} bytes`);
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  // A file that was packed before it was put on the server, such as `places.csv.gz`.
  const isPacked = body[0] === 0x1f && body[1] === 0x8b;
  const content = isPacked ? gunzipSync(body, { maxOutputLength: MAX_BYTES }) : body;
  // FITS, the format of astronomy, is no text. One character for each byte keeps it whole.
  const isFits = content.subarray(0, 9).toString('latin1') === 'SIMPLE  =';
  return content.toString(isFits ? 'latin1' : 'utf8');
}
