import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readOtherCharges, readWritingCharges } from './books.ts';
import { orWarn } from './limits.ts';

const WRITING = [
  'answers',
  'checkable',
  'exact',
  'explanations',
  'news',
  'outcomes',
  'parts',
  'questions',
  'years',
] as const;

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'books-'));
  await mkdir(path.join(root, 'state'));
  for (const [i, name] of WRITING.entries()) {
    const at = '2027-01-01T00:00:00Z';
    const batch = { id: name, submitted_at: at, reserved_usd: i + 1, settled: null };
    await writeFile(path.join(root, `state/${name}.json`), JSON.stringify({ batches: [batch] }));
  }
});
afterEach(() => rm(root, { recursive: true, force: true }));

it('counts what every job that writes has spent, except its own', async () => {
  const total = (charges: readonly { reserved_usd: number }[]) =>
    charges.reduce((sum, each) => sum + each.reserved_usd, 0);
  expect(total(await readWritingCharges(root))).toBe(45);
  for (const [i, name] of WRITING.entries()) {
    expect(total((await readOtherCharges(root, name))())).toBe(45 - (i + 1));
  }
});

it('knows every kind of work that keeps books', async () => {
  // A new kind of work has a folder with a state file, and has to count against the limits.
  const folders = await readdir(import.meta.dirname, { withFileTypes: true });
  const names = folders.filter((each) => each.isDirectory()).map(({ name }) => name);
  // What volunteers' agents write costs nothing.
  expect(names.filter((name) => name !== 'volunteers').sort()).toEqual(
    WRITING.filter((name) => name !== 'explanations'),
  );
});

it('does not lose the work of a job when GitHub does not answer', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  await orWarn('Not told', Promise.reject(new Error('GitHub answered 502')));
  expect(log).toHaveBeenCalledWith('::warning::Not told: GitHub answered 502');
  log.mockRestore();
});
