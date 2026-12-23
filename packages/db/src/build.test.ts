import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Dataset, emptyDataset } from '@whatssettled/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildDatabase } from './build.ts';
import { loadDataset } from './load.ts';

const at = '2026-12-23T05:17:00Z';

function sample(): Dataset {
  return {
    ...emptyDataset(),
    fields: [
      {
        id: 'mathematics',
        parent_id: null,
        name: 'Mathematics',
        scheme_code: null,
        openalex_id: null,
        tier: 'formal',
      },
    ],
    // P1 refers to P2, which comes after it.
    problems: (['P1', 'P2'] as const).map((id) => ({
      id,
      slug: 'a-question',
      title: 'A question',
      lifecycle: id === 'P1' ? 'merged' : 'active',
      successor_id: id === 'P1' ? 'P2' : null,
      featured_rank: null,
      created_at: at,
    })),
    problem_fields: ['P1', 'P2'].map((problem_id) => ({ problem_id, field_id: 'mathematics' })),
    statements: [
      {
        id: 'S1',
        problem_id: 'P2',
        role: 'main',
        label: 'Main part',
        sort: 0,
        lifecycle: 'active',
        successor_id: null,
      },
    ],
    statement_versions: [
      {
        id: 'S1.v1',
        statement_id: 'S1',
        kind: 'formal',
        language: 'lean4',
        body: null,
        norm_hash: 'ab'.repeat(32),
        lean_name: 'a_question',
        context_json: { toolchain: 'v4', nested: { line: 12, tags: ['x', null] } },
        translates_id: null,
        source_record_version_id: null,
        license_spdx: null,
        created_at: at,
      },
    ],
  };
}

let dir: string;
let path: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'build-db-'));
  path = join(dir, 'nested/site.sqlite');
});
afterEach(() => rm(dir, { recursive: true }));

describe('buildDatabase', () => {
  it('gives back exactly what went in', async () => {
    await buildDatabase(sample(), path);
    expect(await loadDataset(path)).toEqual(sample());
    expect(await readdir(join(dir, 'nested'))).toEqual(['site.sqlite']);
  });

  it('holds more rows than fit in one insert', async () => {
    const dataset = sample();
    dataset.aliases = Array.from({ length: 1201 }, (_, index) => ({
      problem_id: 'P2',
      alias: `Name ${index}`,
      norm: `name ${index}`,
      kind: 'name',
    }));
    await buildDatabase(dataset, path);
    expect((await loadDataset(path)).aliases).toHaveLength(1201);
  });

  it('reports a broken reference and keeps the last good file', async () => {
    await buildDatabase(sample(), path);
    const broken = sample();
    broken.statements = [];
    await expect(buildDatabase(broken, path)).rejects.toThrow(
      'statement_versions row 1 refers to a missing row in statements',
    );
    expect(await loadDataset(path)).toEqual(sample());
    expect(await readdir(join(dir, 'nested'))).toEqual(['site.sqlite']);
  });

  it('refuses words the tier does not allow', async () => {
    const dataset = sample();
    dataset.claim_statements = [
      { claim_id: 'C1', statement_version_id: 'S1.v1', effect: 'repeats', match_rule: 'curated' },
    ];
    await expect(buildDatabase(dataset, path)).rejects.toThrow('"repeats"');
  });

  it('refuses a problem without a field', async () => {
    await expect(buildDatabase({ ...sample(), problem_fields: [] }, path)).rejects.toThrow('P1');
  });
});

it('loadDataset refuses a file that is not there', async () => {
  await expect(loadDataset(path)).rejects.toThrow('ENOENT');
});

it('schema.sql matches schema.ts', async () => {
  const packageDir = fileURLToPath(new URL('..', import.meta.url));
  const generated = execFileSync(
    'pnpm',
    ['exec', 'drizzle-kit', 'export', '--dialect', 'sqlite', '--schema', 'src/schema.ts'],
    { cwd: packageDir, encoding: 'utf8' },
  );
  const committed = await readFile(join(packageDir, 'schema.sql'), 'utf8');
  expect(generated, 'Run pnpm --filter @whatssettled/db schema:generate').toBe(committed);
}, 30_000);
