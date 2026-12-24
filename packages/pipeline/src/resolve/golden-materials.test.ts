import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Adapter } from '@whatssettled/adapter-kit';
import type { Dataset } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadAdapters } from '../adapters.ts';
import { linkClaims } from '../claims/index.ts';
import { resolve } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-materials');
const now = () => new Date('2026-12-24T18:00:00Z');

/**
 * What two sources call the same thing, copied from their own files: every compound in both
 * papers about the A-Lab, and 65 withdrawn structures drawn at random with the title that
 * Crossref has for the paper. Claude read each pair. No researcher of the field has.
 */
const pairs = z
  .array(
    z.strictObject({
      kind: z.enum(['material', 'structure']),
      id: z.string(),
      left: z.string(),
      right: z.string(),
    }),
  )
  .parse(JSON.parse(await readFile(path.join(FIXTURE, 'pairs.golden.json'), 'utf8')));
const materials = pairs.filter(({ kind }) => kind === 'material');
const structures = pairs.filter(({ kind }) => kind === 'structure');

/** The letters and digits of a title, without the marks that each source has for raised text. */
const plain = (text: string) =>
  text
    .replace(/<[^>]*>/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase();

let folder: string;
let data: Dataset;
/** The page of a thing, by the identifier or the formula that is among its names. */
const pagesOf = (name: string) => {
  const ids = data.aliases.filter((row) => row.alias === name).map((row) => row.problem_id);
  return data.problems.filter((row) => ids.includes(row.id));
};
const statementOf = (problemId: string) =>
  data.statements.find((row) => row.problem_id === problemId)?.id;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'golden-materials-'));
  await cp(FIXTURE, folder, { recursive: true });
  const store = new RecordStore(folder);
  const adapters: Adapter[] = await loadAdapters(REPO_ROOT);
  await resolve({ store, adapters, curation: { featured: [], answers: [] }, now });
  await linkClaims({ store, adapters, curation: { actors: [], links: [] }, now });
  data = await store.readAll();
});
afterAll(() => rm(folder, { recursive: true }));

describe('100 real pairs of what two sources say about one thing', () => {
  it('has one page for each pair, and none besides', () => {
    expect(pairs).toHaveLength(100);
    expect(data.problems).toHaveLength(100);
  });

  it('puts both papers about a compound on its page, and nothing about another', () => {
    const wrong = materials.filter(({ id, left, right }) => {
      const [page, ...more] = pagesOf(left);
      const said = data.positions.filter((row) => row.statement_id === statementOf(page?.id ?? ''));
      const records = said.map((row) => row.source_record_version_id?.split('@')[0]).sort();
      return (
        more.length > 0 ||
        left !== right ||
        JSON.stringify(records) !== JSON.stringify([`alab-review:${id}`, `alab:${id}`])
      );
    });
    expect(wrong).toEqual([]);
  });

  it('puts the notice of a publisher on the page of the structure that the paper reported', () => {
    const versionsOf = new Map(data.statement_versions.map((row) => [row.id, row.statement_id]));
    const wrong = structures.filter(({ id, left, right }) => {
      const [page, ...more] = pagesOf(id);
      const statement = statementOf(page?.id ?? '');
      const claims = data.claim_statements
        .filter((row) => versionsOf.get(row.statement_version_id ?? '') === statement)
        .map((row) => row.claim_id);
      const notices = data.assertions.filter(
        (row) => claims.includes(row.claim_id ?? '') && row.dimension === 'retracted',
      );
      return (
        more.length > 0 ||
        claims.length !== 1 ||
        notices.length !== 1 ||
        plain(page?.title ?? '') !== plain(left) ||
        plain(left) !== plain(right)
      );
    });
    expect(wrong).toEqual([]);
  });
});
