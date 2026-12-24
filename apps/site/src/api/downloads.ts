import { Hono } from 'hono';
import { ApiError } from './errors.ts';

/** The part of an R2 bucket that is used here. */
interface StoredFile {
  size: number;
  httpEtag: string;
  /** R2 sets all three, and leaves the ones that do not apply undefined. */
  range?: { offset?: number; length?: number; suffix?: number };
  /** Missing when a condition of the request was not met. */
  body?: ReadableStream;
}
interface Bucket {
  get(key: string, options: { onlyIf: Headers; range: Headers }): Promise<StoredFile | null>;
}

export interface DownloadBindings {
  /** Holds only files made to be downloaded. Raw responses are in another, private bucket. */
  DOWNLOADS?: Bucket;
}

const TYPES: Readonly<Record<string, string>> = {
  gz: 'application/gzip',
  json: 'application/json; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
};
const HOUR = 3600;
const YEAR = 31_536_000;

export const downloads = new Hono<{ Bindings: DownloadBindings }>();

downloads.get('/downloads/:set{latest|\\d{4}-\\d{2}}/:file{[A-Za-z0-9_.-]+}', async (c) => {
  const { set, file } = c.req.param();
  const { headers } = c.req.raw;
  const stored = await c.env.DOWNLOADS?.get(`${set}/${file}`, { onlyIf: headers, range: headers });
  if (!stored) {
    return new ApiError(
      'not-found',
      'There is no such file. The current ones are listed in /downloads/latest/manifest.json',
    ).toResponse();
  }
  c.header('ETag', stored.httpEtag);
  c.header('Cache-Control', `public, max-age=${set === 'latest' ? HOUR : YEAR}`);
  c.header('Access-Control-Allow-Origin', '*');
  c.header('Accept-Ranges', 'bytes');
  if (!stored.body) return c.body(null, headers.has('If-None-Match') ? 304 : 412);
  c.header('Content-Type', TYPES[file.split('.').at(-1) ?? ''] ?? 'application/octet-stream');
  const { range, size } = stored;
  if (headers.has('Range') && range) {
    const offset = range.suffix === undefined ? (range.offset ?? 0) : size - range.suffix;
    const length = range.suffix ?? range.length ?? size - offset;
    c.header('Content-Range', `bytes ${offset}-${offset + length - 1}/${size}`);
    c.header('Content-Length', String(length));
    return c.body(stored.body, 206);
  }
  c.header('Content-Length', String(size));
  return c.body(stored.body);
});
