import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { emitFacts } from '@whatssettled/adapter-kit';
import { jsonObject } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadAdapters } from '../adapters.ts';

const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-pages');
const adapters = new Map(
  (await loadAdapters(path.resolve(import.meta.dirname, '../../../..'))).map((adapter) => [
    adapter.manifest.id,
    adapter,
  ]),
);

const record = z.strictObject({
  source: z.string(),
  native_id: z.string(),
  url: z.string(),
  title: z.string(),
  fields: jsonObject,
});
type Saved = z.output<typeof record>;
const pairs = z.array(z.strictObject({ same: z.boolean(), a: record, b: record }));

function pageOf({ source, ...saved }: Saved): string | undefined {
  const adapter = adapters.get(source);
  if (!adapter) throw new Error(`no adapter ${source}`);
  const rest = { locator: {}, derived_from: null, derived_version: null };
  return emitFacts(adapter, { ...saved, ...rest }).page?.key;
}

/**
 * Entries that two sources or two authors have about one thing, and entries that look
 * alike and are not. Claude read each pair on 2026-12-24, by its name, kind, place and
 * dates. No researcher of the field has checked them.
 */
describe.each([
  ['cryptography', 85, 15],
  ['archaeology', 100, 20],
])('real pairs of entries in %s', (field, same, different) => {
  const read = async () =>
    pairs.parse(JSON.parse(await readFile(path.join(FIXTURE, `${field}.json`), 'utf8')));

  it(`puts ${same} pairs on one page, and keeps ${different} look-alikes apart`, async () => {
    const labeled = await read();
    expect(labeled.filter((pair) => pair.same)).toHaveLength(same);
    expect(labeled.filter((pair) => !pair.same)).toHaveLength(different);
    const wrong = labeled.filter(({ same, a, b }) => (pageOf(a) === pageOf(b)) !== same);
    expect(wrong.map(({ a, b }) => [a.title, b.title])).toEqual([]);
  });
});
