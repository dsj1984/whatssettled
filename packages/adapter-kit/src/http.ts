import { setTimeout as sleep } from 'node:timers/promises';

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
}

export interface HttpClient {
  /** Ask for `base64` when the file is not text, such as an Excel file. */
  get(
    url: string,
    headers?: Record<string, string>,
    encoding?: 'utf8' | 'base64',
  ): Promise<HttpResponse>;
}

export interface HttpClientOptions {
  readonly minIntervalMs: number;
  /** Other hosts that a redirect may lead to. */
  readonly alsoHosts?: readonly string[];
  readonly fetch?: typeof fetch;
  readonly sleep?: (ms: number) => Promise<unknown>;
  readonly now?: () => number;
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

  async function attempt(url: string, headers: Record<string, string>): Promise<Response> {
    const delay = nextAllowed - now();
    if (delay > 0) await wait(delay);
    try {
      return await doFetch(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json, */*;q=0.5', ...headers },
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } finally {
      nextAllowed = now() + options.minIntervalMs;
    }
  }

  return {
    async get(url, headers = {}, encoding = 'utf8') {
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
              body: await readBody(response, url, encoding),
              etag: response.headers.get('etag'),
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
        await wait(Math.max(backoff, retryAfter ?? 0));
      }
    },
  };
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

async function readBody(
  response: Response,
  url: string,
  encoding: 'utf8' | 'base64',
): Promise<string> {
  if (!response.body) return '';
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes > MAX_BYTES) throw new Error(`${url} sent more than ${MAX_BYTES} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString(encoding);
}
