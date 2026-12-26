import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { RawItem } from './types.ts';

const run = promisify(execFile);

export interface GitSource {
  readonly url: string;
  readonly include: readonly string[];
  readonly context: readonly string[];
  /** Read instead of the head of the default branch. */
  readonly commit?: string | undefined;
}

/**
 * The repositories we read are other people's. Nothing in them may run or
 * point outside the clone: no hooks, no symlinks, no submodules, no filters
 * from the user's own configuration, and only the protocol we asked for.
 */
async function git(args: readonly string[], protocol: string, cwd?: string): Promise<string> {
  const safe = ['core.hooksPath=/dev/null', 'core.symlinks=false', 'protocol.allow=never'];
  const { stdout } = await run(
    'git',
    [...safe, `protocol.${protocol}.allow=always`].flatMap((item) => ['-c', item]).concat(args),
    {
      ...(cwd ? { cwd } : {}),
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' },
      maxBuffer: 256 * 1024 * 1024,
      timeout: 10 * 60_000,
    },
  );
  return stdout;
}

function protocolOf(url: string): string {
  return new URL(url).protocol.replace(':', '');
}

/** The commit to read: the one asked for, or the head of the default branch. */
export async function probeGit(source: GitSource): Promise<string> {
  if (source.commit) return source.commit;
  const out = await git(['ls-remote', '--', source.url, 'HEAD'], protocolOf(source.url));
  const commit = /^([0-9a-f]{40,64})\s/.exec(out)?.[1];
  if (!commit) throw new Error(`${source.url} did not report a commit for HEAD`);
  return commit;
}

/** Whether a path fits a context pattern, where `*` stays within one folder. */
function fits(pattern: string, name: string): boolean {
  const parts = pattern.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${parts.join('[^/]*')}$`).test(name);
}

/** Downloads only the files asked for, at the commit asked for or the newest one. */
export async function* fetchGit(source: GitSource): AsyncIterable<RawItem> {
  const protocol = protocolOf(source.url);
  const dir = await mkdtemp(path.join(tmpdir(), 'whatssettled-git-'));
  try {
    await git(['init', '-q', '--', dir], protocol);
    await git(['remote', 'add', '--', 'origin', source.url], protocol, dir);
    await git(
      ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', source.commit ?? 'HEAD'],
      protocol,
      dir,
    );
    const patterns = [...source.include, ...source.context.map((file) => `/${file}`)];
    await git(['sparse-checkout', 'set', '--no-cone', ...patterns], protocol, dir);
    await git(['checkout', '-q', 'FETCH_HEAD'], protocol, dir);
    const commit = (await git(['rev-parse', 'HEAD'], protocol, dir)).trim();

    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile())
      .map((entry) =>
        path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'),
      )
      .filter((name) => !name.startsWith('.git/'))
      .sort();
    const context: Record<string, string> = { commit };
    for (const pattern of source.context) {
      const found = files.filter((name) => fits(pattern, name));
      if (found.length === 0) throw new Error(`${source.url} has no file ${pattern}`);
      for (const name of found) context[name] = await readFile(path.join(dir, name), 'utf8');
    }
    const names = files.filter((name) => !Object.hasOwn(context, name));
    for (const name of names) {
      yield { name, url: source.url, body: await readFile(path.join(dir, name), 'utf8'), context };
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
