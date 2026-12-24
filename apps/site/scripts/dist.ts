import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The files that Cloudflare serves. `astro build` empties it, and the other scripts add to it. */
export const CLIENT = fileURLToPath(new URL('../dist/client', import.meta.url));

/** Takes the files one at a time, so they need not fit in memory together. */
export async function writeFiles(
  files: Iterable<readonly [path: string, content: string | Uint8Array]>,
  folder = '',
): Promise<number> {
  let count = 0;
  for (const [path, content] of files) {
    const file = join(CLIENT, folder, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    count += 1;
  }
  return count;
}
