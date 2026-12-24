import { fetchFile, probeFile } from './file.ts';
import { fetchGit, probeGit } from './git.ts';
import { fetchJsonApi, probeJsonApi } from './json-api.ts';
import type { Adapter, AdapterDefinition, FetchContext, RawItem } from './types.ts';

/** A feed only ever gives what is new, so a sweep would take everything else for gone. */
function notAnAdapter(id: string): Error {
  return new Error(`${id} is a feed. Feeds are read by packages/pipeline/src/discover`);
}

/** Adds the fetcher for the manifest's kind. Pass `probe` or `fetch` to replace it. */
export function defineAdapter(
  definition: AdapterDefinition & Partial<Pick<Adapter, 'probe' | 'fetch'>>,
): Adapter {
  const { manifest } = definition;

  function probe({ http, repoRoot }: FetchContext): Promise<string | null> {
    switch (manifest.kind) {
      case 'git':
        return probeGit(manifest.git);
      case 'json-api':
        return probeJsonApi(manifest.api, http);
      case 'file':
        return probeFile(manifest.file, http, repoRoot);
      case 'feed':
        return Promise.reject(notAnAdapter(manifest.id));
    }
  }

  function fetch({ http, repoRoot }: FetchContext): AsyncIterable<RawItem> {
    switch (manifest.kind) {
      case 'git':
        return fetchGit(manifest.git);
      case 'json-api':
        return fetchJsonApi(manifest.api, http);
      case 'file':
        return fetchFile(manifest.file, http, repoRoot);
      case 'feed':
        throw notAnAdapter(manifest.id);
    }
  }

  return { probe, fetch, ...definition };
}
