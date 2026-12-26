import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { fetchGit, probeGit } from './git.ts';

let dir: string;
let commit: string;
const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'kit-git-'));
  mkdirSync(path.join(dir, 'data/deep'), { recursive: true });
  writeFileSync(path.join(dir, 'data/b.txt'), 'b');
  writeFileSync(path.join(dir, 'data/deep/a.txt'), 'a');
  writeFileSync(path.join(dir, 'data/skip.md'), 'no');
  writeFileSync(path.join(dir, 'version'), '7');
  symlinkSync('/etc/hostname', path.join(dir, 'data/link.txt'));
  git('init', '-q');
  git('config', 'uploadpack.allowFilter', 'true');
  git('add', '.');
  git(
    '-c',
    'user.name=t',
    '-c',
    'user.email=t@example.org',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'x',
  );
  commit = git('rev-parse', 'HEAD');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('reads only the files asked for, with the commit and context', async () => {
  const source = {
    url: pathToFileURL(dir).href,
    include: ['/data/**/*.txt'],
    context: ['version'],
  };
  expect(await probeGit(source)).toBe(commit);
  const items = [];
  for await (const item of fetchGit(source)) items.push(item);
  expect(items.map((item) => item.name)).toEqual([
    'data/b.txt',
    'data/deep/a.txt',
    'data/link.txt',
  ]);
  expect(items[0]).toMatchObject({ body: 'b', context: { commit, version: '7' } });
  // A symlink arrives as the text of its target, so it cannot reach outside the clone.
  expect(items[2]?.body).toBe('/etc/hostname');
});

it('hands over a folder of context, and stops when a file it needs is missing', async () => {
  const source = { url: pathToFileURL(dir).href, include: ['/version'], context: ['data/*.txt'] };
  const items = [];
  for await (const item of fetchGit(source)) items.push(item);
  expect(items.map((item) => item.name)).toEqual(['version']);
  expect(Object.keys(items[0]?.context ?? {})).toEqual(['commit', 'data/b.txt', 'data/link.txt']);

  const missing = fetchGit({ ...source, context: ['docs/*.md'] });
  await expect(missing[Symbol.asyncIterator]().next()).rejects.toThrow('has no file docs/*.md');
});

it('reads the commit asked for, also when the source has moved on', async () => {
  const source = { url: pathToFileURL(dir).href, include: ['/data/b.txt'], context: [], commit };
  writeFileSync(path.join(dir, 'data/b.txt'), 'newer');
  git('add', '.');
  git(
    ...['-c', 'user.name=t', '-c', 'user.email=t@example.org', '-c', 'commit.gpgsign=false'],
    ...['commit', '-q', '-m', 'newer'],
  );
  expect(git('rev-parse', 'HEAD')).not.toBe(commit);
  expect(await probeGit(source)).toBe(commit);
  const items = [];
  for await (const item of fetchGit(source)) items.push(item);
  expect(items).toMatchObject([{ body: 'b', context: { commit } }]);
});
