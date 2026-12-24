import { expect, it } from 'vitest';
import { createWorker } from '../worker/worker.ts';

const content = 'twelve bytes';
const bucket = {
  async get(key: string, { onlyIf, range }: { onlyIf: Headers; range: Headers }) {
    if (key !== 'latest/index.json' && key !== '2026-12/index.json') return null;
    const about = { size: content.length, httpEtag: '"e1"' };
    if (onlyIf.get('If-None-Match') === '"e1"') return about;
    if (range.has('Range')) {
      return {
        ...about,
        range: { offset: 7, length: 5, suffix: undefined },
        body: new Response(content.slice(7)).body,
      };
    }
    return { ...about, body: new Response(content).body };
  },
};
const app = createWorker(async () => new Response());
const get = (path: string, headers = {}, env: object = { DOWNLOADS: bucket }) =>
  app.request(`https://example.org/downloads/${path}`, { headers }, env);

it('serves a file, the latest for an hour and a dated one for a year', async () => {
  const latest = await get('latest/index.json');
  expect(await latest.text()).toBe(content);
  expect(latest.headers.get('Content-Type')).toContain('application/json');
  expect(latest.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect(latest.headers.get('Cache-Control')).toBe('public, max-age=3600');
  const dated = await get('2026-12/index.json');
  expect(dated.headers.get('Cache-Control')).toBe('public, max-age=31536000');
});

it('serves a part, and nothing when the reader has the file', async () => {
  const part = await get('latest/index.json', { Range: 'bytes=7-' });
  expect(part.status).toBe(206);
  expect(part.headers.get('Content-Range')).toBe('bytes 7-11/12');
  expect(await part.text()).toBe('bytes');
  expect((await get('latest/index.json', { 'If-None-Match': '"e1"' })).status).toBe(304);
});

it('has no other file, and answers before the bucket exists', async () => {
  expect((await get('latest/nothing.gz')).status).toBe(404);
  expect((await get('latest/index.json', {}, {})).status).toBe(404);
});
