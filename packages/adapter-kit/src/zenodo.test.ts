import { describe, expect, it } from 'vitest';
import { zenodoFile } from './zenodo.ts';

const page = (...files: string[]) =>
  `<link rel="canonical" href="https://zenodo.org/records/12">${files
    .map((file) => `<a href="/records/12/files/${file}?download=1">x</a>`)
    .join('')}`;

async function download(html: string, file: string | RegExp) {
  const asked: string[] = [];
  const http = {
    get: async (url: string) => {
      asked.push(url);
      return { status: 200, body: asked.length === 1 ? html : 'a,b', etag: null };
    },
  };
  for await (const _ of zenodoFile('10', file).fetch({ http }));
  return asked.at(-1);
}

describe('zenodoFile', () => {
  it('finds a file whose name holds the version', async () => {
    const html = page('list_v2.5.csv', 'list_v2.5.csv', 'notes.csv');
    expect(await download(html, /^list_v[\d.]+\.csv$/)).toBe(
      'https://zenodo.org/api/records/12/files/list_v2.5.csv/content',
    );
  });

  it('stops when no file fits, or more than one', async () => {
    await expect(download(page('notes.csv'), /^list/)).rejects.toThrow('0 files');
    await expect(download(page('list_1.csv', 'list_2.csv'), /^list/)).rejects.toThrow('2 files');
  });
});
