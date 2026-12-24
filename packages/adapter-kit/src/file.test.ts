import { expect, it } from 'vitest';
import { fetchFile, probeFile } from './file.ts';
import type { HttpClient } from './http.ts';

function pages(bodies: Record<string, string>): HttpClient {
  return {
    async get(url) {
      return { status: 200, body: bodies[url] ?? '', etag: null };
    },
  };
}

it('reads several pages as one source, each under its own name', async () => {
  const file = { urls: ['https://a.example/wiki/One', 'https://a.example/wiki/Two'] };
  const http = pages({ 'https://a.example/wiki/One': 'first', 'https://a.example/wiki/Two': 'x' });
  const items = [];
  for await (const item of fetchFile(file, http, '/')) items.push([item.name, item.body]);
  expect(items).toEqual([
    ['One', 'first'],
    ['Two', 'x'],
  ]);

  const changed = pages({
    'https://a.example/wiki/One': 'first',
    'https://a.example/wiki/Two': 'y',
  });
  expect(await probeFile(file, http, '/')).not.toBe(await probeFile(file, changed, '/'));
});
