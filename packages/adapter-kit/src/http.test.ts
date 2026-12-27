import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { createHttpClient, HttpError, parseRetryAfter, USER_AGENT } from './http.ts';

function client(responses: (Response | Error)[], minIntervalMs = 0, budgetMs = Infinity) {
  let clock = 0;
  const waits: number[] = [];
  const fetch = vi.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    if (next instanceof Error) throw next;
    return next;
  });
  const http = createHttpClient({
    minIntervalMs,
    budgetMs,
    fetch: fetch as unknown as typeof globalThis.fetch,
    now: () => clock,
    sleep: async (ms) => {
      waits.push(ms);
      clock += ms;
    },
  });
  return { http, fetch, waits };
}
const status = (code: number, headers = {}) => new Response('x', { status: code, headers });
const URL_A = 'https://a.example/list';

describe('createHttpClient', () => {
  it('names itself, and spaces requests out', async () => {
    const { http, fetch, waits } = client([status(200), status(200)], 3000);
    await http.get(URL_A);
    await http.get(URL_A);
    expect(waits).toEqual([3000]);
    expect(fetch.mock.calls[0]).toMatchObject([URL_A, { headers: { 'user-agent': USER_AGENT } }]);
  });

  it('retries network and server errors three times, then gives up', async () => {
    const { http, waits } = client([new TypeError('reset'), status(500), status(503), status(502)]);
    await expect(http.get(URL_A)).rejects.toThrow('HTTP 502');
    expect(waits).toEqual([5000, 30_000, 120_000]);
  });

  it('gives up at once on a wait that would use up its time', async () => {
    const slow = () => status(429, { 'retry-after': '600' });
    const { http, waits } = client([slow(), slow(), slow(), slow()], 0, 25 * 60_000);
    await expect(http.get(URL_A)).rejects.toThrow('more than 25 minutes');
    expect(waits).toEqual([600_000, 600_000]);
  });

  it('waits as long as the server asks, within reason', async () => {
    const polite = client([status(429, { 'retry-after': '60' }), status(200)]);
    await polite.http.get(URL_A);
    expect(polite.waits).toEqual([60_000]);
    const endless = client([status(429, { 'retry-after': '86400' })]);
    await expect(endless.http.get(URL_A)).rejects.toThrow('HTTP 429');
  });

  it('does not retry a refusal', async () => {
    const { http, fetch } = client([status(403)]);
    await expect(http.get(URL_A)).rejects.toBeInstanceOf(HttpError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('unpacks a compressed file', async () => {
    const { http } = client([new Response(new Uint8Array(gzipSync('id,title\n1,Ištunda')))]);
    expect((await http.get(URL_A)).body).toBe('id,title\n1,Ištunda');
  });

  it('keeps every byte of a FITS file', async () => {
    const bytes = Buffer.from([...Buffer.from('SIMPLE  = T'), 0x00, 0x80, 0xff]);
    const { http } = client([new Response(new Uint8Array(bytes))]);
    expect(Buffer.from((await http.get(URL_A)).body, 'latin1')).toEqual(bytes);
  });

  it('names the next page', async () => {
    const link = '</list?page=1>; rel="prev", </list?page=3>; rel="next"';
    const { http } = client([status(200, { link }), status(200)]);
    expect((await http.get(URL_A)).next).toBe('https://a.example/list?page=3');
    expect((await http.get(URL_A)).next).toBeNull();
  });

  it('refuses a redirect to another host', async () => {
    const moved = status(200);
    Object.defineProperty(moved, 'url', { value: 'https://b.example/list' });
    await expect(client([moved]).http.get(URL_A)).rejects.toThrow('redirected to another host');
  });
});

it('parseRetryAfter reads seconds and dates', () => {
  expect(parseRetryAfter('5', 0)).toBe(5000);
  expect(parseRetryAfter('Thu, 01 Jan 1970 00:00:09 GMT', 4000)).toBe(5000);
  expect(parseRetryAfter('soon', 0)).toBeNull();
  expect(parseRetryAfter(null, 0)).toBeNull();
});
