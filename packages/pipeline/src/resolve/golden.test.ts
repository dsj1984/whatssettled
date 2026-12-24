import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { currentPositions } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import { loadAdapters } from '../adapters.ts';
import { derive } from '../derive.ts';
import { resolve } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden');
const now = new Date('2026-12-24T06:00:00Z');

const pairs = z
  .array(
    z.strictObject({
      pair: z.tuple([z.string(), z.string()]),
      label: z.enum(['same', 'different']),
      why: z.string(),
      found: z.boolean().default(true),
    }),
  )
  .parse(parse(await readFile(path.join(FIXTURE, 'matches.golden.yaml'), 'utf8')));

let folder: string;
let store: RecordStore;
/** The statement each entry was attached to. */
const statementOf = new Map<string, string>();

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'golden-'));
  await cp(FIXTURE, folder, { recursive: true });
  store = new RecordStore(folder);
  const adapters = await loadAdapters(REPO_ROOT);
  await resolve({ store, adapters, curation: { featured: [], answers: [] }, now: () => now });
  await derive(store, now);
  const versions = await store.read('source_record_versions');
  const recordOf = new Map(versions.map((row) => [row.id, row.source_record_id]));
  for (const { statement_id, source_record_version_id } of await store.read('positions')) {
    statementOf.set(recordOf.get(source_record_version_id ?? '') ?? '', statement_id);
  }
});
afterAll(() => rm(folder, { recursive: true }));

describe('200 labeled pairs of real entries', () => {
  it('has enough of both kinds, and an entry for each', async () => {
    const known = new Set((await store.read('source_records')).map((row) => row.id));
    expect(pairs).toHaveLength(200);
    expect(pairs.filter(({ label }) => label === 'different').length).toBeGreaterThanOrEqual(60);
    expect(pairs.flatMap(({ pair }) => pair).filter((id) => !known.has(id))).toEqual([]);
  });

  it('never joins two different statements', () => {
    const joined = pairs.filter(
      ({ label, pair: [a, b] }) =>
        label === 'different' && statementOf.has(a) && statementOf.get(a) === statementOf.get(b),
    );
    expect(joined).toEqual([]);
  });

  it('finds every match that an identifier can prove, and only those', () => {
    const wrong = pairs.filter(({ label, found, pair: [a, b] }) => {
      const isJoined = statementOf.has(a) && statementOf.get(a) === statementOf.get(b);
      return label === 'same' && isJoined !== found;
    });
    expect(wrong).toEqual([]);
  });
});

it('finds the same disagreements in the saved entries as before', async () => {
  const data = await store.readAll();
  const names = new Map(data.sources.map((row) => [row.id, row.name]));
  const positions = new Map(currentPositions(data).map((row) => [row.id, row]));
  const problems = new Map(data.problems.map((row) => [row.id, row.title]));
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const say = (id: string | null) => {
    const position = positions.get(id ?? '');
    return position ? `${names.get(position.source_id)} "${position.original_word}"` : '?';
  };
  const lines = data.discrepancies.map((row) => {
    const statement = statements.get(row.statement_id);
    const title = `${problems.get(statement?.problem_id ?? '')}, ${statement?.label}`;
    return `${title} | ${row.type} | ${say(row.left_position)} | ${say(row.right_ref)}`;
  });
  await expect(`${lines.sort().join('\n')}\n`).toMatchFileSnapshot(
    'fixtures/golden/disagreements.golden.txt',
  );
});
