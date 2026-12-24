import { describe, expect, it } from 'vitest';
import type { HttpClient } from './http.ts';
import { zenodoFile } from './zenodo.ts';

const PAGE = `<link rel="canonical" href="https://zenodo.org/records/22">
  <a href="/records/22/files/data_1.1.json?download=1">data_1.1.json</a>
  <a href="/records/22/files/data_1.1.json?preview=1">Preview</a>
  <a href="/records/22/files/readme.md?download=1">readme.md</a>
  <a href="/records/11/files/data_1.0.json">An older version</a>`;

const http: HttpClient = {
  get: (url) => {
    const body = url.endsWith('/content') ? `body of ${url}` : PAGE;
    return Promise.resolve({ status: 200, body, etag: null });
  },
};

async function read(wanted: string | RegExp) {
  const items = [];
  for await (const item of zenodoFile('10', wanted).fetch({ http })) items.push(item);
  return items;
}

describe('zenodoFile', () => {
  it('reads the file from the newest version', async () => {
    expect(await zenodoFile('10', 'data.json').probe({ http })).toBe('22');
    expect(await read(/^data_[\d.]+\.json$/)).toEqual([
      {
        name: 'data_1.1.json',
        url: 'https://zenodo.org/records/22',
        body: 'body of https://zenodo.org/api/records/22/files/data_1.1.json/content',
        context: { commit: '22' },
      },
    ]);
  });

  it('stops when no file, or more than one, has such a name', async () => {
    await expect(read(/\.csv$/)).rejects.toThrow('0 files');
    await expect(read(/./)).rejects.toThrow('2 files');
  });
});
