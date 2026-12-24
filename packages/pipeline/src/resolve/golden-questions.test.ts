import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadAdapters } from '../adapters.ts';
import { type MatchAnswer, readCuration } from './curation.ts';
import { resolve } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-questions');

/**
 * Every pair that Open Problems in Quantum Mechanics itself links to the QIQCOP Zoo, and
 * the questions of these lists that are closest to one in Formal Conjectures. Claude
 * labeled them by reading both entries. No researcher has checked the labels.
 */
const pairs = z
  .array(
    z.strictObject({
      pair: z.tuple([z.string(), z.string()]),
      label: z.enum(['same', 'different']),
    }),
  )
  .parse(JSON.parse(await readFile(path.join(FIXTURE, 'pairs.golden.json'), 'utf8')));

let folder: string;
let known: Set<string>;
/** The statement each entry was attached to. */
const statementOf = new Map<string, string>();

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'golden-questions-'));
  await cp(FIXTURE, folder, { recursive: true });
  const store = new RecordStore(folder);
  const adapters = await loadAdapters(REPO_ROOT);
  known = new Set((await store.read('source_records')).map((row) => row.id));
  const settle = async (answers: readonly MatchAnswer[]) => {
    const now = () => new Date('2026-12-24T18:00:00Z');
    await resolve({ store, adapters, curation: { featured: [], answers }, now });
    const versions = await store.read('source_record_versions');
    const recordOf = new Map(versions.map((row) => [row.id, row.source_record_id]));
    for (const { statement_id, source_record_version_id } of await store.read('positions')) {
      statementOf.set(recordOf.get(source_record_version_id ?? '') ?? '', statement_id);
    }
  };
  // The answers go by the numbers of the data repository, and here they are others.
  const names = z
    .record(z.string(), z.string())
    .parse(JSON.parse(await readFile(path.join(FIXTURE, 'statements.json'), 'utf8')));
  await settle([]);
  const answers = (await readCuration(REPO_ROOT)).answers.flatMap((answer) => {
    const statement = statementOf.get(names[answer.statement] ?? '');
    return known.has(answer.record) && statement ? [{ ...answer, statement }] : [];
  });
  statementOf.clear();
  await rm(folder, { recursive: true });
  await cp(FIXTURE, folder, { recursive: true });
  await settle(answers);
});
afterAll(() => rm(folder, { recursive: true }));

const isJoined = ([a, b]: readonly [string, string]) =>
  statementOf.has(a) && statementOf.get(a) === statementOf.get(b);

describe('labeled pairs of questions in quantum information and computing theory', () => {
  it('has 100 or more, and an entry for each', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(100);
    expect(pairs.flatMap(({ pair }) => pair).filter((id) => !known.has(id))).toEqual([]);
  });

  it('never joins two different questions', () => {
    const wrong = pairs.filter(({ label, pair }) => label === 'different' && isJoined(pair));
    expect(wrong).toEqual([]);
  });

  it('joins every pair that asks the same', () => {
    const missed = pairs.filter(({ label, pair }) => label === 'same' && !isJoined(pair));
    expect(missed).toEqual([]);
  });
});
