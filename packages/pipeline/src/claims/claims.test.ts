import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  type Adapter,
  defineAdapter,
  defineManifest,
  type FactsInput,
  nameActor,
} from '@whatssettled/adapter-kit';
import { type Dataset, sha256Hex, sourceRecordVersionId } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { derive } from '../derive.ts';
import { resolve } from '../resolve/index.ts';
import { parseClaimCuration, readClaimCuration } from './curation.ts';
import { linkClaims } from './index.ts';
import { githubFile } from './links.ts';

const DAY_MS = 24 * 3_600_000;
const LAB = nameActor('The Lab', 'organization');
const CHECKER = nameActor('A. Checker');

type Claim = NonNullable<FactsInput['claims']>[number];
type Assertion = NonNullable<FactsInput['assertions']>[number];

/** An adapter whose saved fields are the facts themselves, so a test can write any. */
function echo(id: string, role: Adapter['manifest']['role']): Adapter {
  return defineAdapter({
    manifest: defineManifest({
      id,
      name: id,
      homeUrl: 'https://a.example',
      role,
      kind: 'file',
      file: { url: 'https://a.example/x' },
      state: 'live',
      cadence: 'every-run',
      minIntervalMs: 0,
      staleAfterHours: 48,
      upstream: null,
      tiers: ['formal'],
      license: { spdx: null, note: null, checkedAt: '2026-12-24' },
      access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
      attribution: id,
      stores: ['title', 'facts'],
    }),
    parserVersion: '1',
    parse: () => [],
    emit: (record) => record.fields.facts as FactsInput,
    shapeOf: () => [],
    guards: { minRecords: 1, maxChangePct: 5, maxGonePct: 5 },
  });
}

const adapters = [
  echo('formal-conjectures', 'registry'),
  echo('lab', 'claimant'),
  echo('palomar', 'checker'),
  echo('curated', 'curated'),
];

const claim = (more: Partial<Claim> = {}): Claim => ({
  key: 'c',
  kind: 'result',
  title: 'A proof',
  claimed_at: '2026-12-01',
  not_shown: null,
  source_url: 'https://a.example/claim',
  actor_ids: [LAB.id],
  ...more,
});
const says = (dimension: Assertion['dimension'], value: string, more: Partial<Assertion> = {}) =>
  ({
    claim_key: 'c',
    dimension,
    value,
    actor_id: LAB.id,
    method: 'reported',
    method_detail: null,
    evidence_key: null,
    source_url: 'https://a.example/claim',
    asserted_at: '2026-12-01',
    ...more,
  }) satisfies Assertion;
const proof = (url: string, more = {}) => ({
  key: 'proof',
  claim_key: 'c',
  kind: 'lean_proof' as const,
  url,
  version_ref: null,
  external_id: null,
  details_json: {},
  stance: 'supports' as const,
  ...more,
});
const PROOF = 'https://github.com/lab/math/blob/main/Proof.lean';

class World {
  readonly store: RecordStore;
  curation = parseClaimCuration([], []);
  #day = 0;

  constructor(folder: string) {
    this.store = new RecordStore(folder);
  }

  get now(): Date {
    return new Date(Date.parse('2027-01-01T06:00:00Z') + this.#day * DAY_MS);
  }

  later(): void {
    this.#day += 1;
  }

  async save(source: string, nativeId: string, facts: FactsInput): Promise<void> {
    const id = `${source}:${nativeId}`;
    const at = this.now.toISOString();
    const row = { id, source_id: source, native_id: nativeId, url: 'https://a.example/entry' };
    const records = await this.store.read('source_records');
    await this.store.write('source_records', [
      ...records.filter((each) => each.id !== id),
      { ...row, first_seen: at, last_seen: at, gone_at: null },
    ]);
    const content_hash = sha256Hex(JSON.stringify([id, facts, at]));
    await this.store.write('source_record_versions', [
      ...(await this.store.read('source_record_versions')),
      {
        id: sourceRecordVersionId(id, content_hash),
        source_record_id: id,
        content_hash,
        snapshot_sha256: null,
        run_id: '01MAJP8JS5WPYMTCFKC3G40VYY',
        title: nativeId,
        // `resolve` reads the file of a declaration from here.
        fields_json: JSON.parse(
          JSON.stringify({ facts, file: `FormalConjectures/Wikipedia/${nativeId}.lean` }),
        ),
        derived_from: null,
        derived_version: null,
        observed_at: at,
      },
    ]);
  }

  /** A declaration in Formal Conjectures, with links to proofs of it. */
  async statement(name: string, value = 'open', proofs: string[] = [], body = `: ${name}`) {
    await this.save('formal-conjectures', name, {
      statements: [
        {
          key: name,
          role: 'main',
          label: name,
          kind: 'formal',
          language: 'lean4',
          body,
          identity_text: body,
          lean_name: name,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: name,
          tier: 'formal',
          value,
          original_word: value,
          source_url: 'https://a.example/fc',
          asserted_at: null,
        },
      ],
      refs: [
        { scheme: 'lean-decl', value: name, relation: 'same' },
        ...proofs.map((url) =>
          url.startsWith('PALOMAR')
            ? ({ scheme: 'palomar', value: url, relation: 'formal_proof' } as const)
            : ({ scheme: 'url', value: url, relation: 'formal_proof' } as const),
        ),
      ],
    });
  }

  async run() {
    const now = () => this.now;
    await this.store.write(
      'sources',
      adapters.map(({ manifest }) => ({
        id: manifest.id,
        name: manifest.name,
        home_url: manifest.homeUrl,
        license_spdx: null,
        license_note: null,
        attribution: manifest.attribution,
        kind: manifest.role,
        upstream_id: null,
        stale_after_h: 48,
        adapter_kind: manifest.kind,
        mode: manifest.mode,
        cadence: manifest.cadence,
        state: 'live' as const,
      })),
    );
    const { store } = this;
    await resolve({ store, adapters, curation: { featured: [], answers: [] }, now });
    const report = await linkClaims({ store, adapters, curation: this.curation, now });
    await derive(store, this.now);
    return { report, data: await store.readAll() };
  }
}

let dir: string;
let world: World;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'claims-'));
  world = new World(dir);
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('A5: a proof link in Formal Conjectures', () => {
  const lab = (more: Partial<FactsInput> = {}): FactsInput => ({
    actors: [LAB],
    claims: [claim()],
    evidence: [proof(PROOF)],
    assertions: [says('claimed', 'asserted')],
    ...more,
  });

  it('attaches the claim whose proof is in that file, at any commit and line', async () => {
    await world.statement('Demo.main', 'solved_unspecified', [
      'https://github.com/lab/math/blob/0123abc/Proof.lean#L7',
    ]);
    await world.save('lab', '1', lab());
    const { report, data } = await world.run();
    expect(report).toMatchObject({ linked: 1, byRule: { A5: 1 }, unlinked: {} });
    expect(data.claim_statements).toEqual([
      { claim_id: 'C1', statement_version_id: 'S1.v1', effect: 'proves', match_rule: 'A5' },
    ]);
    expect(data.statement_status[0]?.headline_text).toMatch(/^A proof is claimed\. No check/);
  });

  it('attaches a registered proof by its identifier, which counts as an outside check', async () => {
    const id = 'PALOMAR-2026-12-01-000001';
    await world.statement('Demo.main', 'disproved', [id]);
    await world.save('palomar', id, {
      actors: [LAB, CHECKER],
      claims: [claim({ actor_role: 'submitter' })],
      evidence: [proof('https://github.com/lab/math/tree/0123abc')],
      assertions: [says('machine_checked', 'passed', { actor_id: CHECKER.id })],
      refs: [{ scheme: 'palomar', value: id, relation: 'same' }],
    });
    const { data } = await world.run();
    expect(data.claim_statements[0]?.effect).toBe('disproves');
    expect(data.claim_actors[0]?.role).toBe('submitter');
    expect(data.statement_status[0]?.headline_rule).toBe('H6');
  });

  it('chooses nothing when two results have their proof in one file', async () => {
    await world.statement('Demo.main', 'solved_unspecified', [PROOF]);
    const second = { ...proof(PROOF), claim_key: 'd' };
    await world.save(
      'lab',
      '1',
      lab({ claims: [claim(), claim({ key: 'd' })], evidence: [proof(PROOF), second] }),
    );
    const { report, data } = await world.run();
    expect(report.ambiguous).toHaveLength(1);
    expect(data.claims).toEqual([]);
  });

  it('ignores a link to a whole repository, and a claim about nothing we list', async () => {
    await world.statement('Demo.main', 'solved_unspecified', ['https://github.com/lab/math']);
    await world.save('lab', '1', lab());
    const { report, data } = await world.run();
    expect(report.unlinked).toEqual({ lab: 1 });
    expect(data.claims).toEqual([]);
    expect(data.actors).toEqual([]);
  });
});

describe("A10: the claim's own theorem is the listed statement", () => {
  const lab = (name: string, statement: string): FactsInput => ({
    actors: [LAB],
    claims: [claim({ theorems: [{ name, statement }] })],
    evidence: [proof(PROOF)],
    assertions: [says('claimed', 'asserted')],
  });

  it('attaches it by name and wording, also behind a namespace of the lab', async () => {
    await world.statement('Demo.main', 'open', [], ': 1  +\n 1 = 2');
    await world.save('lab', '1', lab('Lab.Numbers.Demo.main', ': 1 + 1 = 2'));
    const { report, data } = await world.run();
    expect(report.byRule).toEqual({ A10: 1 });
    expect(data.claim_statements).toMatchObject([{ effect: 'proves', match_rule: 'A10' }]);
    // A claim, and no more than that.
    expect(data.statement_status[0]?.headline_rule).toBe('H8');
  });

  it.each([
    ['Lab.Demo.main', ': 1 + 1 = 3'],
    ['Lab.Other.main', ': 1 + 1 = 2'],
    ['main', ': 1 + 1 = 2'],
  ])('attaches nothing for %s%s', async (name, statement) => {
    await world.statement('Demo.main', 'open', [], ': 1 + 1 = 2');
    await world.save('lab', '1', lab(name, statement));
    const { data } = await world.run();
    expect(data.claims).toEqual([]);
  });

  it('disproves a statement that the registry negated', async () => {
    await world.statement('Demo.main', 'disproved', [], ': ¬ ∀ n, n = 0');
    await world.save('lab', '1', lab('Demo.main', ': ¬ ∀ n, n = 0'));
    expect((await world.run()).data.claim_statements[0]?.effect).toBe('disproves');
  });

  it('stays with the wording that it states', async () => {
    await world.statement('Demo.main', 'open', [], ': old');
    await world.run();
    world.later();
    await world.statement('Demo.main', 'open', [], ': new');
    await world.save('lab', '1', lab('Demo.main', ': old'));
    const { data } = await world.run();
    expect(data.claim_statements.map((row) => row.statement_version_id)).toEqual(['S1.v1']);
  });

  it('leaves the word to a curated link that says it is only a part', async () => {
    world.curation = parseClaimCuration(
      [{ claim: 'lab:1#c', about: [{ lean_name: 'Demo.main', effect: 'partial' }] }],
      [],
    );
    await world.statement('Demo.main', 'open', [], ': 1 = 1');
    await world.save('lab', '1', lab('Demo.main', ': 1 = 1'));
    expect((await world.run()).data.claim_statements).toMatchObject([{ effect: 'partial' }]);
  });
});

describe('curated links', () => {
  const check = (more: Partial<Claim>, assertions = [passed()]): FactsInput => ({
    actors: [CHECKER],
    claims: [claim({ title: 'Better title', actor_ids: [CHECKER.id], ...more })],
    assertions,
  });
  const passed = (on = '2026-12-05') =>
    says('machine_checked', 'passed', { actor_id: CHECKER.id, asserted_at: on });
  const lab: FactsInput = {
    actors: [LAB],
    claims: [claim()],
    evidence: [proof(PROOF)],
    assertions: [says('claimed', 'asserted')],
  };
  const about = [{ lean_name: 'Demo.main', effect: 'proves' as const }];

  it('adds a check to the claim it is about, and keeps who made the claim', async () => {
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    await world.save('curated', 'check', check({ same_as: 'lab:1#c', about }));
    const { data } = await world.run();
    expect(data.claims).toMatchObject([
      { id: 'C1', title: 'Better title', source_record_id: 'lab:1' },
    ]);
    expect(data.claim_actors).toMatchObject([{ actor_id: 'the-lab', role: 'claimant' }]);
    expect(data.statement_status[0]?.headline_rule).toBe('H6');
    expect(data.discrepancies.map((row) => row.type)).toEqual(['evidence_ahead']);
  });

  it('never counts a check by the lab itself as independent, under any name', async () => {
    const system = 'Lab System';
    world.curation = parseClaimCuration(
      [],
      [
        { name: 'The Lab', kind: 'organization' },
        { name: system, kind: 'ai_system', operator: 'The Lab' },
      ],
    );
    const own = says('machine_checked', 'passed', { actor_id: nameActor(system).id });
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    await world.save('curated', 'check', {
      ...check({ same_as: 'lab:1#c', about, actor_ids: [nameActor(system).id] }, [own]),
      actors: [nameActor(system)],
    });
    const { data } = await world.run();
    expect(data.statement_status[0]?.headline_rule).toBe('H7');
  });

  it('takes the direction from the curated link when the registry leaves it unsaid', async () => {
    await world.statement('Demo.main', 'solved_unspecified', [PROOF]);
    await world.save('lab', '1', lab);
    await world.save(
      'curated',
      'rival',
      check({ about: [{ lean_name: 'Demo.main', effect: 'disproves' }] }),
    );
    const { data } = await world.run();
    expect(data.claim_statements.map((row) => row.effect)).toEqual(['disproves', 'disproves']);
  });

  it('reports a link that points at nothing, and still finishes', async () => {
    world.curation = parseClaimCuration([{ claim: 'lab:9#c', about }], []);
    await world.statement('Demo.main');
    await world.save('curated', 'lost', check({ same_as: 'lab:8#c' }));
    await world.save(
      'curated',
      'typo',
      check({ about: [{ ...about[0], lean_name: 'Demo.mian' } as never] }),
    );
    const { report } = await world.run();
    expect(report.unknown).toHaveLength(3);
    expect(report.linked).toBe(0);
  });

  it('stays with the wording it was made about until somebody checks again', async () => {
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    await world.save('curated', 'check', check({ same_as: 'lab:1#c', about }));
    await world.run();
    world.later();
    await world.statement('Demo.main', 'open', [], ': another wording');
    const changed = await world.run();
    expect(changed.data.claim_statements.map((row) => row.statement_version_id)).toEqual(['S1.v1']);
    expect(changed.data.statement_status[0]?.headline_text).toContain('an earlier wording');

    world.later();
    await world.save(
      'curated',
      'check',
      check({ same_as: 'lab:1#c', about }, [passed('2027-01-03')]),
    );
    const again = await world.run();
    expect(again.data.claim_statements.map((row) => row.statement_version_id).sort()).toEqual([
      'S1.v1',
      'S1.v2',
    ]);
    expect(again.data.statement_status[0]?.headline_text).not.toContain('an earlier wording');
    // What was said before stays on record.
    expect(again.data.assertions.filter((row) => row.dimension === 'machine_checked')).toHaveLength(
      2,
    );
  });

  it('finds a statement by its file and the end of its name, when there is just one', async () => {
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    const file = 'FormalConjectures/Wikipedia/Demo.main.lean';
    const named = (lean_name: string) =>
      check({ same_as: 'lab:1#c', about: [{ lean_name, file, effect: 'proves' }] });
    await world.save('curated', 'check', named('main'));
    const found = await world.run();
    expect(found.data.claim_statements).toMatchObject([{ statement_version_id: 'S1.v1' }]);
    world.later();
    await world.save('curated', 'check', named('ain'));
    expect((await world.run()).report.unknown).toHaveLength(1);
  });

  it('takes a title for readers from the curated link', async () => {
    world.curation = parseClaimCuration([{ claim: 'lab:1#c', about, title: 'The proof' }], []);
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    expect((await world.run()).data.claims[0]?.title).toBe('The proof');
  });

  it('is not a new check when only the date of the page moved', async () => {
    const dated = (on: string, how: string) =>
      check({ same_as: 'lab:1#c', about }, [
        { ...passed(on), method_detail: how, date_moves: true },
      ]);
    const dates = (data: Dataset) =>
      data.assertions
        .filter((row) => row.dimension === 'machine_checked')
        .map((row) => row.asserted_at)
        .sort();
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    await world.save('curated', 'check', dated('2026-12-05', 'at commit a'));
    await world.run();
    world.later();
    await world.save('curated', 'check', dated('2026-12-09', 'at commit a'));
    expect(dates((await world.run()).data)).toEqual(['2026-12-05']);
    world.later();
    await world.save('curated', 'check', dated('2026-12-11', 'at commit b'));
    expect(dates((await world.run()).data)).toEqual(['2026-12-05', '2026-12-11']);
  });

  it('changes nothing in a second run', async () => {
    await world.statement('Demo.main');
    await world.save('lab', '1', lab);
    await world.save('curated', 'check', check({ same_as: 'lab:1#c', about }));
    const first = await world.run();
    expect((await world.run()).data).toEqual(first.data);
  });

  it('refuses two claims that are each the same as the other', async () => {
    await world.save('lab', '1', { ...lab, claims: [claim({ same_as: 'lab:2#c' })] });
    await world.save('lab', '2', { ...lab, claims: [claim({ same_as: 'lab:1#c' })] });
    await expect(world.run()).rejects.toThrow('in a circle');
  });
});

it('githubFile names a file whatever its version', () => {
  expect(githubFile('https://github.com/a/B/blob/main/x/Y.lean#L1-L9')).toBe('a/b/x/y.lean');
  expect(githubFile('https://github.com/a/B/commit/0123')).toBeNull();
  expect(githubFile('https://a.example/a/b/blob/main/x')).toBeNull();
});

it('the curation files of this repository can be read', async () => {
  const curation = await readClaimCuration(path.resolve(import.meta.dirname, '../../../..'));
  expect(new Set(curation.actors.map((actor) => actor.id)).size).toBe(curation.actors.length);
});
