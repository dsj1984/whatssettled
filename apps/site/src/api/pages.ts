import { ApiError } from './errors.ts';
import type { Meta } from './stored.ts';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

/** The query without `cursor` and `limit`, so a cursor cannot be used with other filters. */
function filtersOf(query: URLSearchParams): string {
  const filters = [...query].filter(([name]) => name !== 'cursor' && name !== 'limit');
  return new URLSearchParams(filters.sort()).toString();
}

function readCursor(cursor: string): [build: string, offset: number, filters: string] {
  try {
    const text = atob(cursor.replaceAll('-', '+').replaceAll('_', '/'));
    const [build, offset, filters] = JSON.parse(text) as unknown[];
    if (
      typeof build === 'string' &&
      Number.isSafeInteger(offset) &&
      Number(offset) >= 0 &&
      typeof filters === 'string'
    ) {
      return [build, Number(offset), filters];
    }
  } catch {
    // Falls through to the same answer as a cursor of the wrong shape.
  }
  throw new ApiError('bad-request', 'The cursor is not one that this API gave out.');
}

function readLimit(text: string | null): number {
  if (text === null) return DEFAULT_LIMIT;
  const limit = /^\d{1,3}$/.test(text) ? Number(text) : 0;
  if (limit < 1 || limit > MAX_LIMIT) {
    throw new ApiError('bad-request', `limit is a number from 1 to ${MAX_LIMIT}.`);
  }
  return limit;
}

/** One page of a list, and the cursor of the next. */
export function page<T>(items: readonly T[], query: URLSearchParams, meta: Meta) {
  const limit = readLimit(query.get('limit'));
  const filters = filtersOf(query);
  const given = query.get('cursor');
  let start = 0;
  if (given !== null) {
    const [build, offset, before] = readCursor(given);
    if (build !== meta.build) {
      throw new ApiError('data-changed', 'Start again without a cursor.');
    }
    if (before !== filters) {
      throw new ApiError('bad-request', 'The cursor belongs to a request with other filters.');
    }
    start = offset;
  }
  const end = start + limit;
  const next = btoa(JSON.stringify([meta.build, end, filters]))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
  return {
    items: items.slice(start, end),
    total: items.length,
    next_cursor: end < items.length ? next : null,
  };
}
