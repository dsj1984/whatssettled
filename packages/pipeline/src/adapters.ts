import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Adapter } from '@whatssettled/adapter-kit';

/** Every folder in packages/adapters is a source, so adding one needs no list to edit. */
export async function loadAdapters(repoRoot: string): Promise<Adapter[]> {
  const root = path.join(repoRoot, 'packages', 'adapters');
  const entries = await readdir(root, { withFileTypes: true });
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  return Promise.all(
    folders.sort().map(async (folder) => {
      const url = pathToFileURL(path.join(root, folder, 'index.ts')).href;
      const { adapter } = (await import(url)) as { adapter?: Adapter };
      if (!adapter) throw new Error(`packages/adapters/${folder}/index.ts exports no adapter`);
      if (adapter.manifest.id !== folder) {
        throw new Error(`packages/adapters/${folder} declares the ID ${adapter.manifest.id}`);
      }
      return adapter;
    }),
  );
}

export function pickAdapters(adapters: readonly Adapter[], ids: readonly string[]): Adapter[] {
  if (ids.length === 0) return [...adapters];
  return ids.map((id) => {
    const adapter = adapters.find((each) => each.manifest.id === id);
    if (!adapter) {
      const known = adapters.map((each) => each.manifest.id).join(', ');
      throw new Error(`No adapter is called ${id}. There are: ${known}`);
    }
    return adapter;
  });
}
