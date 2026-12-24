import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadAdapters } from './adapters.ts';
import { ingest } from './ingest.ts';
import { preview } from './preview.ts';
import { resolve } from './resolve/index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');
const ID = 'fda-early-approvals';
const pages: Record<string, string> = JSON.parse(
  readFileSync(path.join(REPO_ROOT, `packages/adapters/${ID}/fixtures/lists.json`), 'utf8'),
);
// In shadow whatever the manifest says, so that the test outlives the day it goes live.
const adapters = (await loadAdapters(REPO_ROOT))
  .filter(({ manifest }) => manifest.id === ID)
  .map((adapter) => ({
    ...adapter,
    fetch: async function* () {
      yield {
        name: 'lists.json',
        url: 'https://example.org',
        body: JSON.stringify(pages),
        context: {},
      };
    },
    guards: { minRecords: 1, maxChangePct: 100, maxGonePct: 100 },
    manifest: { ...adapter.manifest, state: 'shadow' as const },
  }));

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'preview-'));
});
afterEach(() => rm(folder, { recursive: true }));

it('shows what a source in shadow would add, and leaves the data as it is', async () => {
  const from = new RecordStore(path.join(folder, 'data'));
  const shadow = new RecordStore(path.join(folder, 'data/shadow'));
  const to = new RecordStore(path.join(folder, 'copy'));
  await ingest(adapters, { store: shadow, snapshots: null, repoRoot: REPO_ROOT });
  const curation = { featured: [], answers: [] };
  const options = { from, shadow, to, adapters, curation, claims: { actors: [], links: [] } };

  const report = await preview(options);
  expect(report.listed.listed).toBeGreaterThan(20);
  const { statement_status, sources, fields } = await to.readAll();
  expect(new Set(statement_status.map((row) => row.headline_rule))).toEqual(
    new Set(['E19', 'E20', 'E21']),
  );
  expect(sources.map((row) => row.state)).toEqual(['live']);
  expect(fields.map((row) => row.openalex_id)).toContain('fields/27');

  expect((await resolve({ store: from, adapters, curation })).listed.listed).toBe(0);
  expect((await shadow.readAll()).problems).toEqual([]);
  await expect(preview(options)).rejects.toThrow('there already');
});
