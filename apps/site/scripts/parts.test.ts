import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { describeFile } from './downloads.ts';
import { writeParts } from './parts.ts';

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'parts-'));
});
afterEach(() => rm(folder, { recursive: true }));

async function save(chunks: string[]) {
  const { stream, files } = writeParts(folder, 'a.gz', 10);
  await pipeline(Readable.from(chunks.map((chunk) => Buffer.from(chunk))), stream);
  return files;
}

it('keeps the plain name of a file that fits', async () => {
  expect(await save(['1234', '567890'])).toEqual([describeFile('a.gz', Buffer.from('1234567890'))]);
  expect(await readdir(folder)).toEqual(['a.gz']);
});

it('cuts a larger file into parts that make it again', async () => {
  const files = await save(['123', '4567890abcdefghijklmno', 'p']);
  expect(files.map(({ name, bytes }) => [name, bytes])).toEqual([
    ['a.gz.part1', 10],
    ['a.gz.part2', 10],
    ['a.gz.part3', 6],
  ]);
  const parts = await Promise.all(files.map(({ name }) => readFile(join(folder, name))));
  expect(Buffer.concat(parts).toString()).toBe('1234567890abcdefghijklmnop');
  expect(files.map(({ name }, i) => describeFile(name, parts[i] ?? Buffer.of()))).toEqual(files);
});
