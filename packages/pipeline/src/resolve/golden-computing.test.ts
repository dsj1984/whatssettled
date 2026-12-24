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
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-computing');
const now = () => new Date('2026-12-24T18:00:00Z');

/**
 * 61 papers drawn at random from ReproDB, each found with its badge on the results page of
 * its conference, and all 39 models with a reported score and an outside run on 2026-12-24.
 * The numbers were worked out from the sources' own files and not by our readers. Claude
 * read each pair. No researcher of the field has checked them.
 */
const pairs = z
  .array(
    z.strictObject({
      claim: z.string(),
      subject: z.string(),
      by: z.string(),
      got: z.string().nullable(),
      result: z.enum(['passed', 'failed']),
      model: z.string().nullable(),
    }),
  )
  .parse(JSON.parse(await readFile(path.join(FIXTURE, 'pairs.golden.json'), 'utf8')));

let folder: string;
let data: Dataset;
/** What the page about each record says, by the record that makes the claim. */
const pageOf = new Map<string, { words: string; checks: Record<string, unknown>[] }>();

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'golden-computing-'));
  await cp(FIXTURE, folder, { recursive: true });
  const store = new RecordStore(folder);
  const adapters: Adapter[] = (await loadAdapters(REPO_ROOT)).map((adapter) => ({
    ...adapter,
    manifest: { ...adapter.manifest, state: 'live' as const },
  }));
  await resolve({ store, adapters, curation: { featured: [], answers: [] }, now });
  await linkClaims({ store, adapters, curation: { actors: [], links: [] }, now });
  data = await store.readAll();

  const versions = new Map(data.statement_versions.map((row) => [row.id, row]));
  for (const { claim_id, statement_version_id } of data.claim_statements) {
    const claim = data.claims.find((row) => row.id === claim_id);
    pageOf.set(claim?.source_record_id ?? '', {
      words: versions.get(statement_version_id)?.body ?? '',
      checks: data.evidence
        .filter((row) => row.claim_id === claim_id && 'repeat' in row.details_json)
        .map((row) => row.details_json),
    });
  }
});
afterAll(() => rm(folder, { recursive: true }));

describe('100 real pairs of a computed result and the check of it', () => {
  it('shows each check on the page of the result that was checked', () => {
    expect(pairs).toHaveLength(100);
    const wrong = pairs.filter(({ claim, subject, by, got, result }) => {
      const page = pageOf.get(claim);
      const [check, ...others] = page?.checks ?? [];
      return !(
        page?.words.includes(subject) &&
        others.length === 0 &&
        check?.by === by &&
        check.result === result &&
        (got === null || String(check.got).startsWith(`${got}, `))
      );
    });
    expect(wrong).toEqual([]);
  });

  it('finds a paper by its DOI without calling that a name', () => {
    const dois = data.aliases.filter(({ alias }) => alias.startsWith('10.'));
    expect(dois.length).toBeGreaterThan(0);
    expect(new Set(dois.map(({ kind }) => kind))).toEqual(new Set(['external_id']));
  });

  it('makes no page about a score that nobody else measured, or the other way around', () => {
    const scores = [...pageOf.keys()].filter((id) => !id.startsWith('reprodb:'));
    expect(scores.sort()).toEqual(
      pairs.flatMap(({ claim, model }) => (model === null ? [] : [claim])).sort(),
    );
    expect(data.problems).toHaveLength(pageOf.size);
  });
});
