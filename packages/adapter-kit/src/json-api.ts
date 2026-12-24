import { type HttpClient, HttpError } from './http.ts';
import type { SourceManifest } from './manifest.ts';
import type { RawItem } from './types.ts';

type Api = Extract<SourceManifest, { kind: 'json-api' }>['api'];

const RESTARTS = 2;

/** A walk longer than this is a cursor that never ends. */
const MAX_PAGES = 20_000;

function pageUrl(api: Api, params: Record<string, string>): string {
  const url = new URL(api.path, api.baseUrl);
  for (const [key, value] of Object.entries({ ...api.query, ...params })) {
    url.searchParams.set(key, value);
  }
  return url.href;
}

/** ETag of a single-document API. Paged APIs have no cheap check. */
export async function probeJsonApi(api: Api, http: HttpClient): Promise<string | null> {
  if (api.paging.style !== 'none') return null;
  const { etag } = await http.get(pageUrl(api, {}));
  return etag;
}

/**
 * Reads every page before returning any. HTTP 409 means the result set moved
 * during the walk, so what was read so far is not one consistent list.
 */
export async function* fetchJsonApi(api: Api, http: HttpClient): AsyncIterable<RawItem> {
  for (let restarts = 0; ; restarts += 1) {
    try {
      yield* await walk(api, http);
      return;
    } catch (error) {
      const moved = error instanceof HttpError && error.status === 409;
      if (!moved || restarts === RESTARTS) throw error;
    }
  }
}

async function walk(api: Api, http: HttpClient): Promise<RawItem[]> {
  const { paging } = api;
  const items: RawItem[] = [];
  let params: Record<string, string> = {};
  let offset = 0;
  if (paging.style === 'offset') {
    params = { [paging.limitParam]: String(paging.pageSize), [paging.offsetParam]: '0' };
  }

  while (items.length < MAX_PAGES) {
    const url = pageUrl(api, params);
    const { body } = await http.get(url);
    items.push({
      name: `page-${String(items.length).padStart(5, '0')}.json`,
      url,
      body,
      context: {},
    });
    if (paging.style === 'none') return items;

    const page = JSON.parse(body) as Record<string, unknown>;
    if (paging.style === 'cursor') {
      const next = page[paging.nextKey];
      if (next === null || next === undefined) return items;
      if (typeof next !== 'string') throw new Error(`${url}: the next cursor is not text`);
      params = { [paging.cursorParam]: next };
    } else if (paging.style === 'page') {
      // The address itself is not followed, because a source could point it anywhere.
      if (!valueAt(page, paging.nextAt)) return items;
      params = { [paging.pageParam]: String(items.length + 1) };
    } else {
      const rows = page[paging.itemsKey];
      const total = page[paging.totalKey];
      if (!Array.isArray(rows) || typeof total !== 'number') {
        throw new Error(`${url}: expected "${paging.itemsKey}" and "${paging.totalKey}"`);
      }
      offset += rows.length;
      if (offset >= total) return items;
      // An empty page before the end would loop for ever, and a sweep that
      // stops early would mark thousands of records as gone.
      if (rows.length === 0) throw new Error(`${url}: empty page at ${offset} of ${total}`);
      params = { ...params, [paging.offsetParam]: String(offset) };
    }
  }
  throw new Error(`${api.baseUrl}${api.path}: more than ${MAX_PAGES} pages`);
}

function valueAt(value: unknown, keys: readonly string[]): unknown {
  return keys.reduce<unknown>(
    (part, key) => (part instanceof Object ? (part as Record<string, unknown>)[key] : undefined),
    value,
  );
}
