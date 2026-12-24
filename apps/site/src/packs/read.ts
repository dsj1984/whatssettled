import { findInPack, packFile, packOf } from './packs.ts';

/** The files that were deployed with the Worker. */
export interface Assets {
  fetch: typeof fetch;
}

/** The host is ignored: only the path selects a file. */
export async function readAsset(assets: Assets, path: string): Promise<Response> {
  const response = await assets.fetch(new URL(path, 'https://assets'));
  if (!response.ok) throw new Error(`The file ${path} is missing: ${response.status}`);
  return response;
}

export async function readFromPack<T>(
  assets: Assets,
  folder: string,
  packs: number,
  key: string,
): Promise<T | null> {
  const { body } = await readAsset(assets, packFile(folder, packOf(key, packs)));
  if (!body) throw new Error(`A file in ${folder} has no content`);
  const text = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).text();
  return findInPack<T>(text, key);
}
