import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { currentPositions, type Dataset } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadAdapters } from '../adapters.ts';
import { derive } from '../derive.ts';
import type { MatchAnswer } from '../resolve/curation.ts';
import { resolve } from '../resolve/index.ts';
import { readClaimCuration } from './curation.ts';
import { linkClaims } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
/** Real entries of every source about the seven seed problems, saved on 2026-12-24. */
const FIXTURE = path.join(import.meta.dirname, 'fixtures/seed-cases');
const now = new Date('2026-12-24T06:00:00Z');

const SPHERE = 'PoincareConjecture.poincare_conjecture.variants.smooth_dimension_four';

let folder: string;
let data: Dataset;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'seed-cases-'));
  await cp(FIXTURE, folder, { recursive: true });
  const store = new RecordStore(folder);
  const adapters = await loadAdapters(REPO_ROOT);
  const match = (answers: MatchAnswer[]) =>
    resolve({ store, adapters, curation: { featured: [], answers }, now: () => now });
  await match([]);
  // The answer in curation/matches.yaml, with the number the statement has here.
  const sphere = (await store.read('statement_versions')).find((row) => row.lean_name === SPHERE);
  const record = 'left-to-solve:opg-smooth-4-dimensional-poincare-conjecture';
  const statement = sphere?.statement_id ?? '';
  await match([{ record, statement, answer: 'same', on: '2026-12-24' }]);
  const curation = await readClaimCuration(REPO_ROOT);
  await linkClaims({ store, adapters, curation, now: () => now });
  await derive(store, now);
  data = await store.readAll();
});
afterAll(() => rm(folder, { recursive: true }));

/** What a reader learns about one statement, in words that hold no IDs. */
function about(leanName: string) {
  const id = data.statement_versions.find((row) => row.lean_name === leanName)?.statement_id;
  const status = data.statement_status.find((row) => row.statement_id === id);
  if (!status) throw new Error(`Nothing is known about ${leanName}`);
  const positions = currentPositions(data);
  const claims = new Map(data.claims.map((row) => [row.id, row.title]));
  const sources = new Map(positions.map((row) => [row.id, row.source_id]));
  return {
    headline: status.headline_text,
    disagreements: data.discrepancies
      .filter((row) => row.statement_id === id)
      .map((row) => {
        const against = claims.get(row.right_ref) ?? sources.get(row.right_ref);
        return `${row.type}: ${sources.get(row.left_position ?? '') ?? '-'}, ${against}`;
      })
      .sort(),
  };
}

const CHECKED = 'independently computer-checked. No named expert review yet.';

// The audit is docs/design/data-source-audit.md. Where a case differs from it, the
// reason and its date are there too, under "Seed cases, as built".
describe('the seven seed cases', () => {
  it('BSD, rank part: the evidence is ahead of the registries, and the prize waits', () => {
    expect(about('WeierstrassCurve.Affine.Rat.weakBSD')).toEqual({
      headline: `A proof is claimed and ${CHECKED} 1 source still says open.`,
      disagreements: [
        "evidence_ahead: formal-conjectures, OpenAI's proof of the rank part of the Birch and Swinnerton-Dyer conjecture",
        "prize_lag: clay, OpenAI's proof of the rank part of the Birch and Swinnerton-Dyer conjecture",
      ],
    });
  });

  it('BSD, full formula: open is right', () => {
    expect(about('WeierstrassCurve.Affine.Rat.strongBSD')).toEqual({
      headline: 'Open. We know of no claimed proof.',
      disagreements: [],
    });
  });

  it('Riemann hypothesis: only the prize is behind', () => {
    expect(about('RiemannHypothesis.riemannHypothesis')).toEqual({
      headline: `A proof is claimed and ${CHECKED}`,
      disagreements: [
        'prize_lag: clay, The Riemann hypothesis, as proved by Levent Alpöge with Claude',
      ],
    });
  });

  it('abc: the evidence is ahead, with two separate claims', () => {
    const { headline, disagreements } = about('ABC.abc');
    expect(headline).toContain(CHECKED);
    expect(disagreements.map((line) => line.split(',')[0])).toEqual([
      'evidence_ahead: formal-conjectures',
      'evidence_ahead: left-to-solve',
    ]);
    const version = data.statement_versions.find((row) => row.lean_name === 'ABC.abc');
    const links = data.claim_statements.filter((row) => row.statement_version_id === version?.id);
    expect(links.map((row) => row.effect)).toEqual(['proves', 'proves']);
  });

  it('Beal: the evidence is ahead', () => {
    expect(about('BealConjecture.beal_conjecture')).toEqual({
      headline: `A proof is claimed and ${CHECKED} 1 source still says open.`,
      disagreements: ["evidence_ahead: formal-conjectures, OpenAI's proof of Beal's conjecture"],
    });
  });

  it.each(['R3', 'periodic'])('Navier-Stokes, %s: two claims, one disputed', (space) => {
    expect(about(`NavierStokes.navier_stokes_breakdown_${space}`)).toEqual({
      headline: 'A proof is claimed, and the claim is disputed.',
      disagreements: [
        'claim_disputed: -, Breakdown of Navier–Stokes solutions with an outside force',
      ],
    });
    expect(about(`NavierStokes.navier_stokes_existence_and_smoothness_${space}`)).toEqual({
      headline: 'A disproof is claimed. No passed check is on record yet.',
      disagreements: [],
    });
  });

  it('Jacobian: the sources agree once the variants are apart', () => {
    expect(about('JacobianConjecture.jacobian_conjecture')).toMatchObject({ disagreements: [] });
    expect(about('JacobianConjecture.jacobian_conjecture_two_variables')).toEqual({
      headline: 'Open. We know of no claimed proof.',
      disagreements: [],
    });
  });

  it('smooth Poincaré in dimension four: a copy is out of date, and a second entry is open', () => {
    expect(about(SPHERE)).toEqual({
      headline: `A disproof is claimed and ${CHECKED} 1 source still says open.`,
      disagreements: [
        "evidence_ahead: left-to-solve, OpenAI's counterexample to the smooth Poincaré conjecture in dimension four",
        'position_conflict: left-to-solve, formal-conjectures',
        'stale_copy: left-to-solve, formal-conjectures',
      ],
    });
  });
});
