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
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-findings');
const now = () => new Date('2026-12-24T18:00:00Z');

/**
 * Drawn at random from FORRT's own files, and not from what our readers made of them.
 * Claude read each one and found that the repeat study and the text of the finding are
 * about the paper. No researcher of the field has checked them.
 */
const pairs = z
  .array(
    z.strictObject({
      id: z.string(),
      doi: z.string(),
      paper: z.string(),
      repeat: z.string(),
      description: z.string(),
    }),
  )
  .parse(JSON.parse(await readFile(path.join(FIXTURE, 'pairs.golden.json'), 'utf8')));

const plain = (text: string) =>
  text
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();

let folder: string;
let data: Dataset;
/** The page that a repeat study is shown on, by its number at FORRT. */
const pageOf = new Map<string, { doi: string | undefined; title: string; repeat: unknown }>();

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'golden-findings-'));
  await cp(FIXTURE, folder, { recursive: true });
  const store = new RecordStore(folder);
  const adapters: Adapter[] = (await loadAdapters(REPO_ROOT)).map((adapter) => ({
    ...adapter,
    manifest: { ...adapter.manifest, state: 'live' as const },
  }));
  await resolve({ store, adapters, curation: { featured: [], answers: [] }, now });
  await linkClaims({ store, adapters, curation: { actors: [], links: [] }, now });
  data = await store.readAll();

  const statementOfVersion = new Map(
    data.statement_versions.map((row) => [row.id, row.statement_id]),
  );
  const statementOf = new Map(
    data.claim_statements.map((row) => [
      row.claim_id,
      statementOfVersion.get(row.statement_version_id),
    ]),
  );
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  for (const { external_id, claim_id, details_json } of data.evidence) {
    const problem = data.problems.find(
      (row) => row.id === problemOf.get(statementOf.get(claim_id) ?? ''),
    );
    if (!external_id || !problem) continue;
    const alias = data.aliases.find(
      (row) => row.problem_id === problem.id && row.alias.startsWith('10.'),
    );
    pageOf.set(external_id, {
      doi: alias?.alias,
      title: problem.title,
      repeat: details_json.title,
    });
  }
});
afterAll(() => rm(folder, { recursive: true }));

describe('100 real pairs of a paper and a study that repeated it', () => {
  it('has a page for most of them, and holds back the rest by their subject', () => {
    const shown = pairs.filter(({ id }) => pageOf.has(id));
    expect(shown.length).toBeGreaterThanOrEqual(90);
  });

  it('shows a repeat on the page of the paper that it repeated, and on no other', () => {
    expect(pairs).toHaveLength(100);
    // The status says that a paper was retracted, so its title does not repeat it.
    const wrong = pairs.filter(({ id, doi, paper, repeat }) => {
      const page = pageOf.get(id);
      if (!page) return false;
      return (
        page.doi !== doi ||
        plain(page.title) !== plain(paper.replace(/^RETRACTED: /, '')) ||
        plain(String(page.repeat)) !== plain(repeat)
      );
    });
    expect(wrong).toEqual([]);
  });

  it('never words a finding with the text of another paper', () => {
    const texts = pairs.map(({ doi, description }) => ({ doi, text: plain(description) }));
    const wrong = data.statement_versions.flatMap(({ statement_id, body }) => {
      const problem = data.statements.find((row) => row.id === statement_id)?.problem_id;
      const names = data.aliases
        .filter((row) => row.problem_id === problem)
        .map((row) => row.alias);
      const words = plain(body ?? '');
      return texts.filter(
        ({ doi, text }) => text.length > 40 && words.includes(text) && !names.includes(doi),
      );
    });
    expect(wrong).toEqual([]);
  });
});
