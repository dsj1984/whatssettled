import { Hono } from 'hono';
import type { DownloadBindings } from '../api/downloads.ts';

// A deploy reaches Cloudflare's locations one after the other. For some seconds a page of
// one version can ask for a stylesheet or script that the answering version does not have.
// scripts/publish-downloads.ts keeps the files of every version in the bucket for that.

const TYPES: Readonly<Record<string, string>> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
};

export const oldAssets = new Hono<{ Bindings: DownloadBindings }>();

oldAssets.get('/_astro/:file{[A-Za-z0-9_.-]+}', async (c, next) => {
  const { file } = c.req.param();
  const type = TYPES[file.split('.').at(-1) ?? ''];
  if (!type) return next();
  // Always the whole file: nothing here is large enough to continue or to check for changes.
  const headers = new Headers();
  const stored = await c.env.DOWNLOADS?.get(`assets/${file}`, { onlyIf: headers, range: headers });
  if (!stored?.body) return next();
  return c.body(stored.body, 200, {
    'Content-Type': type,
    // The name holds a hash of the content.
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
});
