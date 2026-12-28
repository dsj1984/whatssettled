import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  currentPositions,
  type Dataset,
  sha256Hex,
  sourceRecordVersionId,
} from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadAdapters } from '../adapters.ts';
import { derive } from '../derive.ts';
import { type Curation, type Featured, type MatchAnswer, readCuration } from './curation.ts';
import { resolve } from './index.ts';
import { QUEUE_SIZE } from './queue.ts';
import { answerQueue, showQueue } from './show-queue.ts';

const adapters = await loadAdapters(path.resolve(import.meta.dirname, '../../../..'));
const DAY_MS = 24 * 3_600_000;

interface Save {
  title?: string;
  fields: Record<string, unknown>;
  derived_from?: string;
  derived_version?: string;
}

/** Saved records of the three real sources, changed from one day to the next. */
class World {
  readonly store: RecordStore;
  featured: Featured[] = [];
  answers: MatchAnswer[] = [];
  #day = 0;

  constructor(folder: string) {
    this.store = new RecordStore(folder);
  }

  get now(): Date {
    return new Date(Date.parse('2027-01-01T06:00:00Z') + this.#day * DAY_MS);
  }

  async addSources(): Promise<void> {
    const rows = adapters.map(({ manifest }) => ({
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
      mode: 'sweep' as const,
      cadence: manifest.cadence,
      state: 'live' as const,
    }));
    await this.store.write('sources', rows);
  }

  async save(source: string, nativeId: string, { title, fields, ...from }: Save): Promise<void> {
    const id = `${source}:${nativeId}`;
    const at = this.now.toISOString();
    const records = await this.store.read('source_records');
    const known = records.find((row) => row.id === id);
    await this.store.write('source_records', [
      ...records.filter((row) => row.id !== id),
      {
        id,
        source_id: source,
        native_id: nativeId,
        url: `https://example.org/${source}/${encodeURIComponent(nativeId)}`,
        first_seen: known?.first_seen ?? at,
        last_seen: at,
        gone_at: null,
      },
    ]);
    const content_hash = sha256Hex(JSON.stringify([id, title, fields, from, at]));
    await this.store.write('source_record_versions', [
      ...(await this.store.read('source_record_versions')),
      {
        id: sourceRecordVersionId(id, content_hash),
        source_record_id: id,
        content_hash,
        snapshot_sha256: null,
        run_id: '01MAJP8JS5WPYMTCFKC3G40VYY',
        title: title ?? null,
        fields_json: fields as Dataset['source_record_versions'][number]['fields_json'],
        derived_from: from.derived_from ?? null,
        derived_version: from.derived_version ?? null,
        observed_at: at,
      },
    ]);
  }

  /** A declaration in Formal Conjectures. */
  async formal(
    name: string,
    status: 'open' | 'solved',
    {
      file = 'FormalConjectures/Wikipedia/Demo.lean',
      title = 'Demo conjecture',
      text = name,
      words = '',
    } = {},
  ): Promise<void> {
    await this.save('formal-conjectures', name, {
      title,
      fields: {
        category: `research ${status}`,
        collection: file.split('/')[1],
        file,
        lean_name: name,
        negated: false,
        proofs: [],
        question: 'yes_no',
        references: [],
        statement: `: Holds "${text}"`,
        subjects: ['11'],
        variables: [],
        ...(words ? { words } : {}),
      },
    });
  }

  async numbered(number: number, status: string, table_row?: number): Promise<void> {
    await this.save('erdos-db', String(number), {
      title: `Erdős Problem ${number}`,
      fields: {
        comments: null,
        formal_note: null,
        formal_state: 'unformalized',
        formal_updated: null,
        formal_url: null,
        informal_note: null,
        informal_state: status,
        informal_updated: '2026-12-01',
        oeis: [],
        prize: null,
        status,
        tags: ['number theory'],
        ...(table_row === undefined ? {} : { table_row }),
      },
    });
  }

  /** An entry of Left to Solve. With a commit, it is a copy of the declaration of that name. */
  async catalog(id: string, solved: boolean, title = id, commit?: string): Promise<void> {
    const copied = commit && { derived_from: `formal-conjectures:${id}`, derived_version: commit };
    await this.save('left-to-solve', id, {
      title,
      fields: {
        claimed: false,
        collection: 'Demo',
        kind: 'open',
        prize: null,
        solved,
        subjects: [],
      },
      ...copied,
    });
  }

  async drop(id: string): Promise<void> {
    const rows = await this.store.read('source_records');
    const gone_at = this.now.toISOString();
    await this.store.write(
      'source_records',
      rows.map((row) => (row.id === id ? { ...row, gone_at } : row)),
    );
  }

  async run() {
    const curation: Curation = { featured: this.featured, answers: this.answers };
    const report = await resolve({ store: this.store, adapters, curation, now: () => this.now });
    const { disagreements } = await derive(this.store, this.now);
    return { ...report, disagreements };
  }

  later(days = 1): void {
    this.#day += days;
  }

  /** The statement an entry is attached to today. */
  async statementOf(record: string): Promise<string | undefined> {
    const data = await this.store.readAll();
    const versions = new Map(
      data.source_record_versions.map((row) => [row.id, row.source_record_id]),
    );
    return currentPositions(data).find(
      (row) => versions.get(row.source_record_version_id ?? '') === record,
    )?.statement_id;
  }

  async problem(id: string) {
    return (await this.store.read('problems')).find((row) => row.id === id);
  }
}

let folder: string;
let world: World;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'resolve-'));
  world = new World(folder);
  await world.addSources();
});
afterEach(() => rm(folder, { recursive: true }));

const ERDOS_7 = { file: 'FormalConjectures/ErdosProblems/7.lean', title: 'Erdős Problem 7' };

describe('matching', () => {
  it('puts the number, the main formal statement and its copy together, and parts beside', async () => {
    await world.numbered(7, 'open');
    await world.formal('Erdos7.erdos_7', 'open', ERDOS_7);
    await world.formal('Erdos7.erdos_7.variants.squarefree', 'solved', ERDOS_7);
    await world.catalog('Erdos7.erdos_7', false, 'Erdős Problem 7', 'abc');
    const { matched } = await world.run();

    const main = await world.statementOf('formal-conjectures:Erdos7.erdos_7');
    expect(await world.statementOf('erdos-db:7')).toBe(main);
    expect(await world.statementOf('left-to-solve:Erdos7.erdos_7')).toBe(main);
    const variant = 'formal-conjectures:Erdos7.erdos_7.variants.squarefree';
    expect(await world.statementOf(variant)).not.toBe(main);
    expect(matched).toEqual({
      'formal-conjectures': { A1: 2 },
      'erdos-db': { A4: 1 },
      'left-to-solve': { A2: 1 },
    });
    const statements = await world.store.read('statements');
    expect(statements.map(({ role, label }) => [role, label])).toEqual([
      ['main', 'Main statement'],
      ['variant', 'Variant: squarefree'],
    ]);
  });

  it('keeps a statement for the whole when a file states only parts', async () => {
    await world.numbered(7, 'proved');
    await world.formal('Erdos7.erdos_7.parts.i', 'open', ERDOS_7);
    const { disagreements } = await world.run();
    expect(await world.statementOf('erdos-db:7')).not.toBe(
      await world.statementOf('formal-conjectures:Erdos7.erdos_7.parts.i'),
    );
    expect(disagreements).toEqual({});
  });

  it('changes nothing in a second run', async () => {
    await world.numbered(7, 'open');
    await world.formal('Erdos7.erdos_7', 'solved', ERDOS_7);
    await world.catalog('someone-else', false, 'Demo conjecture');
    await world.run();
    const before = await world.store.readAll();
    world.later();
    await world.run();
    expect(await world.store.readAll()).toEqual(before);
  });

  it('follows a new address without calling it a new position', async () => {
    await world.numbered(7, 'open');
    await world.run();
    const [before] = await world.store.read('positions');
    world.later();
    await world.numbered(7, 'open', 7);
    await world.run();
    const source_url = 'https://teorth.github.io/erdosproblems/?page=7&pageSize=1';
    expect(await world.store.read('positions')).toEqual([{ ...before, source_url }]);
    expect(await world.store.read('changes')).toEqual([]);
  });
});

describe('IDs', () => {
  it('survive the first formal statement of a numbered problem', async () => {
    await world.numbered(7, 'open');
    await world.run();
    const before = await world.statementOf('erdos-db:7');
    world.later();
    await world.formal('Erdos7.erdos_7', 'open', ERDOS_7);
    await world.run();
    expect(await world.statementOf('formal-conjectures:Erdos7.erdos_7')).toBe(before);
    expect(await world.store.read('problems')).toHaveLength(1);
  });

  it('survive a renamed declaration and a moved file, and keep the old name', async () => {
    await world.formal('Demo.old_name', 'open', { text: 'same text' });
    await world.run();
    const before = await world.statementOf('formal-conjectures:Demo.old_name');
    world.later();
    await world.drop('formal-conjectures:Demo.old_name');
    await world.formal('Demo.new_name', 'open', { text: 'same text' });
    await world.run();
    expect(await world.statementOf('formal-conjectures:Demo.new_name')).toBe(before);

    world.later();
    const file = 'FormalConjectures/Other/Moved.lean';
    await world.formal('Demo.new_name', 'open', { text: 'same text', file });
    await world.run();
    expect(await world.statementOf('formal-conjectures:Demo.new_name')).toBe(before);
    const problems = await world.store.read('problems');
    expect(problems.filter((row) => row.lifecycle === 'active')).toHaveLength(1);
    const aliases = (await world.store.read('aliases')).map((row) => row.alias);
    expect(aliases).toEqual(expect.arrayContaining(['Demo.old_name', 'Demo.new_name']));
  });

  it('gives a changed text a new version of the same statement', async () => {
    await world.formal('Demo.demo', 'open', { text: 'first' });
    await world.run();
    world.later();
    await world.formal('Demo.demo', 'open', { text: 'second' });
    await world.run();
    const versions = await world.store.read('statement_versions');
    expect(versions.map((row) => row.id).sort()).toEqual(['S1.v1', 'S1.v2']);
  });

  it('takes over the words beside an unchanged statement', async () => {
    const words = async () =>
      (await world.store.read('statement_versions')).map((row) => [
        row.id,
        row.context_json.in_words,
      ]);
    await world.formal('Demo.demo', 'open');
    await world.run();
    expect(await words()).toEqual([['S1.v1', undefined]]);
    for (const text of ['Is there one?', 'Is there $1$?']) {
      world.later();
      await world.formal('Demo.demo', 'open', { words: text });
      await world.run();
      expect(await words()).toEqual([['S1.v1', { text, license_spdx: 'CC-BY-4.0' }]]);
    }
  });

  it('are retired and never reused when the last source drops a problem', async () => {
    await world.formal('Demo.demo', 'open');
    await world.run();
    world.later();
    await world.drop('formal-conjectures:Demo.demo');
    await world.formal('Next.next', 'open', { file: 'FormalConjectures/Wikipedia/Next.lean' });
    await world.run();
    expect((await world.problem('P1'))?.lifecycle).toBe('removed');
    expect((await world.problem('P2'))?.lifecycle).toBe('active');
  });
});

describe('copies', () => {
  const NAME = 'Demo.demo';

  it('reports a copy that fell behind as a stale copy, and never as a second opinion', async () => {
    await world.formal(NAME, 'open');
    await world.catalog(NAME, false, 'Demo', 'abc');
    expect((await world.run()).disagreements).toEqual({});
    world.later();
    await world.formal(NAME, 'solved');
    expect((await world.run()).disagreements).toEqual({ stale_copy: 1 });
    world.later();
    await world.catalog(NAME, true, 'Demo', 'def');
    expect((await world.run()).disagreements).toEqual({});
  });

  it('takes an answer the upstream never gave as the copying site’s own', async () => {
    await world.formal(NAME, 'open');
    await world.catalog(NAME, true, 'Demo', 'abc');
    expect((await world.run()).disagreements).toEqual({ position_conflict: 1 });
    // It stays its own after the upstream comes to agree.
    world.later();
    await world.formal(NAME, 'solved');
    expect((await world.run()).disagreements).toEqual({});
    const own = currentPositions(await world.store.readAll()).find(
      (row) => row.source_id === 'left-to-solve',
    );
    expect(own?.derived_from_position).toBeNull();
  });
});

describe('the review queue', () => {
  const RECORD = 'left-to-solve:other-list-1';

  it('asks about an equal title and never attaches it by itself', async () => {
    await world.formal('Demo.demo', 'open');
    await world.catalog('other-list-1', true, 'Demo Conjecture');
    const report = await world.run();
    expect(report).toMatchObject({ queued: 1, unmatched: { 'left-to-solve': 1 } });
    expect(await world.statementOf(RECORD)).toBeUndefined();
  });

  it.each([
    ['same', 'S1'],
    ['different', undefined],
  ] as const)('acts on the answer "%s" and does not ask again', async (answer, statement) => {
    await world.formal('Demo.demo', 'open');
    await world.catalog('other-list-1', true, 'Demo Conjecture');
    await world.run();
    world.answers = [{ record: RECORD, statement: 'S1', answer, on: '2027-01-02' }];
    world.later();
    expect((await world.run()).queued).toBe(0);
    expect(await world.statementOf(RECORD)).toBe(statement);
  });

  it('takes back everything that rested on a wrong answer', async () => {
    await world.formal('Demo.demo', 'open');
    await world.catalog('other-list-1', true, 'Demo Conjecture');
    const wrong = { record: RECORD, statement: 'S1', on: '2027-01-02' };
    world.answers = [{ ...wrong, answer: 'same' }];
    expect((await world.run()).disagreements).toEqual({ position_conflict: 1 });
    world.later();
    world.answers = [{ ...wrong, answer: 'different' }];
    expect((await world.run()).disagreements).toEqual({});
    expect(await world.statementOf(RECORD)).toBeUndefined();
    expect(await world.store.read('discrepancies')).toEqual([]);
  });

  it('stops at its size and lets an item go after 60 days', async () => {
    for (let i = 0; i <= QUEUE_SIZE; i += 1) {
      const file = `FormalConjectures/Wikipedia/Demo${i}.lean`;
      await world.formal(`Demo${i}.demo`, 'open', { file, title: `Conjecture number ${i}` });
      await world.catalog(`other-list-${i}`, true, `Conjecture number ${i}`);
    }
    expect(await world.run()).toMatchObject({ queued: QUEUE_SIZE, waiting: 1 });
    world.later(61);
    // The first 25 lapse together, and the one that waited gets its turn.
    expect(await world.run()).toMatchObject({ queued: 1, waiting: 0 });
  });

  it('rejects an answer about a statement that does not exist', async () => {
    world.answers = [{ record: RECORD, statement: 'S99', answer: 'same', on: '2027-01-02' }];
    await expect(world.run()).rejects.toThrow('S99');
  });
});

it('ranks and names the featured problems from the curation file', async () => {
  await world.formal('Demo.demo', 'open');
  world.featured = [
    {
      problem: 'Demo.demo',
      title: 'The demo question',
      aliases: ['DQ'],
      statements: { 'Demo.weak': 'Weak form' },
    },
  ];
  await world.run();
  expect(await world.problem('P1')).toMatchObject({
    title: 'The demo question',
    slug: 'the-demo-question',
    featured_rank: 1,
  });
  const aliases = await world.store.read('aliases');
  expect(aliases.map(({ alias, kind }) => [alias, kind])).toEqual(
    expect.arrayContaining([
      ['DQ', 'abbreviation'],
      ['Demo conjecture', 'name'],
    ]),
  );
});

it('records a change only when a known statement gets a new headline', async () => {
  await world.formal('Demo.demo', 'open');
  await world.run();
  expect(await world.store.read('changes')).toEqual([]);
  world.later();
  await world.formal('Demo.demo', 'solved');
  await world.run();
  const [change, ...rest] = await world.store.read('changes');
  expect(rest).toEqual([]);
  expect(change).toMatchObject({ statement_id: 'S1', at: world.now.toISOString() });
  expect(change?.before_text).not.toBe(change?.after_text);
});

it('shows the queue in a terminal and saves an answer that the next run reads', async () => {
  await world.formal('Demo.demo', 'open');
  await world.catalog('other-list-1', true, 'Demo Conjecture');
  await world.run();
  const shown = await showQueue(world.store);
  expect(shown).toContain('Demo Conjecture');
  expect(shown).toContain('S1 of Demo conjecture');
  const [item] = await world.store.read('match_decisions');
  if (!item) throw new Error('Nothing was queued');

  await mkdir(path.join(folder, 'curation'));
  await writeFile(path.join(folder, 'curation/featured.yaml'), '# None yet\n');
  await writeFile(path.join(folder, 'curation/matches.yaml'), '# None yet\n');
  await answerQueue(world.store, folder, item.id, 'same', world.now);
  world.answers = [...(await readCuration(folder)).answers];
  await world.run();
  expect(await world.statementOf('left-to-solve:other-list-1')).toBe('S1');
  await expect(answerQueue(world.store, folder, item.id, 'same')).rejects.toThrow('not waiting');
});
