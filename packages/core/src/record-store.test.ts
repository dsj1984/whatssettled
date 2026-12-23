import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IdLedger } from './ledger.ts';
import { RecordStore } from './record-store.ts';
import type { Actor, SourceRecord } from './records.ts';

const at = '2026-12-23T05:17:00Z';
const actor = (id: string): Actor => ({
  id,
  name: id,
  kind: 'person',
  url: null,
  operator_id: null,
});
const record = (source_id: string, native_id: string): SourceRecord => ({
  id: `${source_id}:${native_id}`,
  source_id,
  native_id,
  url: 'https://example.org/',
  first_seen: at,
  last_seen: at,
  gone_at: null,
});

let root: string;
let store: RecordStore;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'record-store-'));
  store = new RecordStore(root);
});
afterEach(() => rm(root, { recursive: true }));

describe('RecordStore', () => {
  it('reads an empty checkout as an empty dataset', async () => {
    const dataset = await store.readAll();
    expect(dataset.problems).toEqual([]);
    expect(dataset.changes).toEqual([]);
  });

  it('writes the same bytes whatever the order, and nothing the second time', async () => {
    const [a, b] = [actor('ada'), actor('bob')];
    const changed = await store.write('actors', [b, a]);
    expect(changed).toEqual([join(root, 'records/actors/all.ndjson')]);

    const reordered = Object.fromEntries(Object.entries(a).reverse()) as unknown as Actor;
    expect(await store.write('actors', [reordered, b])).toEqual([]);
    expect(await store.read('actors')).toEqual([a, b]);
    expect(await readFile(changed[0] ?? '', 'utf8')).toMatch(/^\{"id":"ada","name":"ada",/);
  });

  it('keeps each source in its own files and removes files that become empty', async () => {
    const rows = Array.from({ length: 40 }, (_, index) => record('first', String(index)));
    await store.write('source_records', [...rows, record('second', '1')]);
    const dir = join(root, 'records/source_records');
    expect(
      (await readdir(dir)).every((name) => /^(first|second)-[0-9a-f]\.ndjson$/.test(name)),
    ).toBe(true);
    expect(await store.read('source_records')).toHaveLength(41);

    await store.write('source_records', rows);
    expect((await readdir(dir)).some((name) => name.startsWith('second'))).toBe(false);
  });

  it('writes nothing when a row is invalid or a key repeats', async () => {
    const bad = { ...actor('ada'), url: 'javascript:alert(1)' };
    await expect(store.write('actors', [actor('bob'), bad])).rejects.toThrow();
    await expect(store.write('actors', [actor('ada'), actor('ada')])).rejects.toThrow('ada');
    expect(await store.read('actors')).toEqual([]);
  });

  it('names the file and line of a bad row', async () => {
    await store.write('actors', [actor('ada')]);
    const path = join(root, 'records/actors/all.ndjson');
    await writeFile(path, `${await readFile(path, 'utf8')}{"id":"bob"}\n`);
    await expect(store.read('actors')).rejects.toThrow('all.ndjson:2 is not a valid actors row');
  });
});

describe('ledgers', () => {
  it('issues in order, keeps an ID for its subject, and survives a reload', async () => {
    const ledger = await store.readLedger('problem');
    expect(ledger.issue('hash-a', at)).toBe('P1');
    expect(ledger.issue('hash-b', at)).toBe('P2');
    expect(ledger.issue('hash-a', at)).toBe('P1');
    expect(await store.writeLedger(ledger)).toBe(true);
    expect(await store.writeLedger(ledger)).toBe(false);

    const reloaded = await store.readLedger('problem');
    expect(reloaded.find('hash-b')).toBe('P2');
    expect(reloaded.issue('hash-c', at)).toBe('P3');
  });

  it('refuses to forget or reassign an issued ID', async () => {
    const ledger = new IdLedger('claim');
    ledger.issue('first', at);
    await store.writeLedger(ledger);

    await expect(store.writeLedger(new IdLedger('claim'))).rejects.toThrow('C1');
    const other = new IdLedger('claim');
    other.issue('second', at);
    await expect(store.writeLedger(other)).rejects.toThrow('C1');
  });

  it('refuses a ledger with a gap', () => {
    expect(() => new IdLedger('claim', [{ id: 'C2', issued_for: 'first', issued_at: at }])).toThrow(
      'C1',
    );
  });
});
