import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { type Adapter, defineAdapter, defineManifest, readStatus } from '@whatssettled/adapter-kit';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAdapters, pickAdapters } from './adapters.ts';
import { syncAlerts } from './alerts.ts';
import { type IngestOptions, ingest, type SourceReport } from './ingest.ts';
import { replay } from './replay.ts';
import { scaffoldAdapter } from './scaffold.ts';
import { SnapshotFolder } from './snapshot.ts';

interface Entry {
  id: string;
  status: string;
  title?: string;
}

const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');
const manifest = defineManifest({
  id: 'demo',
  name: 'Demo',
  homeUrl: 'https://demo.example',
  role: 'registry',
  kind: 'file',
  file: { url: 'https://demo.example/list.json' },
  state: 'live',
  cadence: 'every-run',
  minIntervalMs: 0,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  license: { spdx: null, note: null, checkedAt: '2026-12-23' },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-23' },
  attribution: 'Demo',
  stores: ['title', 'status'],
});

/** A source whose pages the test can change between runs. */
class Demo {
  version = 'v1';
  pages: string[] = [];
  parserVersion = '1';

  constructor() {
    this.set(Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, status: 'open' })));
  }

  set(entries: Entry[], version = this.version): void {
    this.version = version;
    this.pages = [
      JSON.stringify(entries.map((entry) => ({ title: `Title ${entry.id}`, ...entry }))),
    ];
  }

  entries(change: (entry: Entry, index: number) => Entry | null): Entry[] {
    const all = JSON.parse(this.pages[0] as string) as Entry[];
    return all.map(change).filter((entry) => entry !== null);
  }

  get adapter(): Adapter {
    const read = (body: string) => JSON.parse(body) as Required<Entry>[];
    return defineAdapter({
      manifest,
      parserVersion: this.parserVersion,
      parse: (item) =>
        read(item.body).map((entry) => ({
          native_id: entry.id,
          url: `https://demo.example/${entry.id}`,
          title: entry.title,
          fields: { status: entry.status },
          locator: { version: item.context.version ?? null },
        })),
      emit: (record) => ({
        statements: [
          {
            key: 's',
            role: 'main',
            label: 'S',
            kind: 'natural',
            language: 'en',
            body: null,
            identity_text: record.native_id,
            lean_name: null,
            context_json: {},
            license_spdx: null,
          },
        ],
        positions: [
          {
            statement_key: 's',
            tier: 'formal',
            value: readStatus({ open: 'open', proved: 'proved' }, String(record.fields.status)),
            original_word: String(record.fields.status),
            source_url: record.url,
            asserted_at: null,
          },
        ],
      }),
      shapeOf: (item) => read(item.body),
      guards: { minRecords: 20, maxChangePct: 5, maxGonePct: 5 },
      probe: async () => this.version,
      fetch: async function* (this: void) {
        yield* [];
      },
    });
  }
}

let dir: string;
let store: RecordStore;
let snapshots: SnapshotFolder;
let demo: Demo;
let clock: number;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'pipeline-'));
  store = new RecordStore(path.join(dir, 'data'));
  snapshots = new SnapshotFolder(path.join(dir, 'snapshots'));
  demo = new Demo();
  clock = Date.parse('2027-01-01T05:17:00Z');
});
afterEach(() => rm(dir, { recursive: true, force: true }));

function withPages(source: Demo): Adapter {
  return {
    ...source.adapter,
    async *fetch() {
      for (const [index, body] of source.pages.entries()) {
        const context = { version: source.version };
        yield { name: `page-${index}`, url: 'https://demo.example', body, context };
      }
    },
  };
}

async function run(options: Partial<IngestOptions> = {}): Promise<SourceReport> {
  clock += 12 * 3_600_000;
  const [report] = await ingest([withPages(demo)], {
    store,
    snapshots,
    repoRoot: REPO_ROOT,
    now: () => new Date(clock),
    ...options,
  });
  return report as SourceReport;
}

/** Every file in the data folder, except those that record the runs themselves. */
async function files(): Promise<Record<string, string>> {
  const names = await readdir(store.root, { recursive: true, withFileTypes: true });
  const found: Record<string, string> = {};
  for (const entry of names) {
    const file = path.join(entry.parentPath, entry.name);
    const name = path.relative(store.root, file);
    if (entry.isFile() && !/^(records\/runs|state)\//.test(name)) {
      found[name] = await readFile(file, 'utf8');
    }
  }
  return found;
}
const record = async (id: string) =>
  (await store.read('source_records')).find((row) => row.native_id === id);
const versionsOf = async (id: string) =>
  (await store.read('source_record_versions')).filter(
    (row) => row.source_record_id === `demo:${id}`,
  );

describe('ingest', () => {
  it('writes nothing but the run when the source has not moved', async () => {
    expect(await run()).toMatchObject({ outcome: 'ok', counts: { added: 40 } });
    const first = await files();
    expect((await run()).outcome).toBe('unchanged');
    expect(await files()).toEqual(first);
    // A new upstream version with the same content is read, and still changes nothing.
    demo.version = 'v2';
    expect(await run()).toMatchObject({ outcome: 'unchanged', counts: { records: 40 } });
    expect(await files()).toEqual(first);
    expect(await store.read('runs')).toHaveLength(3);
  });

  it('adds a version for a changed record and leaves the others alone', async () => {
    await run();
    const seen = (await record('n1'))?.last_seen;
    demo.set(
      demo.entries((e) => (e.id === 'n0' ? { ...e, status: 'proved' } : e)),
      'v2',
    );
    expect(await run()).toMatchObject({
      outcome: 'ok',
      counts: { changed: 1, status_changed: 1 },
      statusChanges: ['n0: open -> proved'],
    });
    expect(await versionsOf('n0')).toHaveLength(2);
    expect((await record('n1'))?.last_seen).toBe(seen);
  });

  it('gives a return to an earlier value a version of its own', async () => {
    await run();
    for (const [status, version] of [
      ['proved', 'v2'],
      ['open', 'v3'],
      ['proved', 'v4'],
    ] as const) {
      demo.set(
        demo.entries((e) => (e.id === 'n0' ? { ...e, status } : e)),
        version,
      );
      await run();
    }
    const rows = (await versionsOf('n0')).sort((a, b) =>
      a.observed_at.localeCompare(b.observed_at),
    );
    expect(rows.map((row) => row.fields_json.status)).toEqual(['open', 'proved', 'open', 'proved']);
    expect(new Set(rows.map((row) => row.id)).size).toBe(4);
  });

  it('marks a record gone after two sweeps without it, and takes it back', async () => {
    await run();
    const all = demo.entries((e) => e);
    demo.set(
      all.filter((e) => e.id !== 'n0'),
      'v2',
    );
    expect(await run()).toMatchObject({ counts: { missing: 1, gone: 0 } });
    expect((await record('n0'))?.gone_at).toBeNull();
    // The version is the same, and the source is read again to confirm.
    expect(await run()).toMatchObject({ counts: { missing: 1, gone: 1 } });
    expect((await record('n0'))?.gone_at).not.toBeNull();
    expect((await run()).outcome).toBe('unchanged');
    demo.set(all, 'v3');
    await run();
    expect((await record('n0'))?.gone_at).toBeNull();
    expect(await versionsOf('n0')).toHaveLength(1);
  });

  it('marks a record gone at once when its file was in this repository', async () => {
    const sweep = async () => {
      clock += 12 * 3_600_000;
      const adapter = withPages(demo);
      const file = { dir: 'packages/adapters/demo/results', extensions: ['.json'] };
      const copied = { ...adapter, manifest: defineManifest({ ...manifest, kind: 'file', file }) };
      const now = () => new Date(clock);
      return (await ingest([copied], { store, snapshots, repoRoot: REPO_ROOT, now }))[0];
    };
    await sweep();
    demo.set(
      demo.entries((e) => (e.id === 'n0' ? null : e)),
      'v2',
    );
    expect(await sweep()).toMatchObject({ outcome: 'ok', counts: { missing: 1, gone: 1 } });
    expect((await record('n0'))?.gone_at).not.toBeNull();
    expect((await sweep())?.outcome).toBe('unchanged');
  });

  describe('holds a broken read, and publishes nothing from it', () => {
    const cases: [string, () => void, string][] = [
      [
        'an unknown status word',
        () => demo.set(demo.entries((e, i) => (i === 0 ? { ...e, status: 'withdrawn' } : e))),
        'Unknown status words: "withdrawn"',
      ],
      [
        'a renamed field',
        () => {
          demo.pages = [demo.pages[0]?.replaceAll('"title"', '"name"') as string];
        },
        'The format changed: title is missing',
      ],
      [
        'a page that is not JSON',
        () => (demo.pages = ['<html>']),
        '1 of 1 items could not be read',
      ],
      [
        'too many status changes',
        () => demo.set(demo.entries((e, i) => (i < 11 ? { ...e, status: 'proved' } : e))),
        '11 of 40 statuses changed',
      ],
      [
        'too few records',
        () => demo.set(demo.entries((e, i) => (i < 5 ? e : null))),
        '5 records, and at least 20',
      ],
    ];

    it.each(cases)('%s', async (_name, breakIt, problem) => {
      await run();
      const before = await files();
      demo.version = 'v2';
      breakIt();
      const report = await run();
      expect(report.outcome).toBe('held');
      expect(report.problems.join('\n')).toContain(problem);
      expect(await files()).toEqual(before);
    });
  });

  it('holds when a field the parser ignores goes missing', async () => {
    demo.pages = [JSON.stringify(demo.entries((e) => ({ ...e, level: 3 }) as Entry))];
    await run();
    demo.pages = [
      JSON.stringify(demo.entries(({ id, status, title }) => ({ id, status, title }) as Entry)),
    ];
    demo.version = 'v2';
    expect((await run()).problems).toEqual(['The format changed: level is missing']);
  });

  it('degrades after two holds, and recovers when a person accepts the change', async () => {
    await run();
    demo.set(
      demo.entries((e) => ({ ...e, status: 'proved' })),
      'v2',
    );
    expect((await run()).degraded).toBe(false);
    expect((await run()).degraded).toBe(true);
    expect((await store.read('sources'))[0]?.state).toBe('degraded');
    expect(await run({ accept: new Set(['demo']) })).toMatchObject({
      outcome: 'ok',
      degraded: false,
      counts: { status_changed: 40 },
    });
    expect((await store.read('sources'))[0]?.state).toBe('live');
  });

  it('reads a held source once a day, however often the pipeline runs', async () => {
    const daily = { ...manifest, cadence: 'daily' as const };
    const sweep = async (hours: number) => {
      clock += hours * 3_600_000;
      const now = () => new Date(clock);
      const adapter = { ...withPages(demo), manifest: daily };
      return (await ingest([adapter], { store, snapshots, repoRoot: REPO_ROOT, now }))[0]?.outcome;
    };
    expect(await sweep(0)).toBe('ok');
    demo.set(
      demo.entries((e) => ({ ...e, status: 'proved' })),
      'v2',
    );
    expect(await sweep(24)).toBe('held');
    expect(await sweep(6)).toBe('not-due');
    expect(await sweep(18)).toBe('held');
    expect(await sweep(6)).toBe('not-due');
    // Waiting its turn does not make it healthy.
    expect((await store.read('sources'))[0]?.state).toBe('degraded');
  });

  it('fails only the source that gives a row that cannot be saved', async () => {
    const good = withPages(demo);
    const bad: Adapter = {
      ...good,
      manifest: { ...manifest, id: 'bad' },
      parse: (item) => good.parse(item).map((each) => ({ ...each, url: 'not an address' })),
      emit: (each) => good.emit({ ...each, url: 'https://demo.example/n' }),
    };
    const now = () => new Date(clock);
    const reports = await ingest([bad, good], { store, snapshots, repoRoot: REPO_ROOT, now });
    expect(reports.map((report) => report.outcome)).toEqual(['failed', 'ok']);
    expect(await store.read('source_records')).toHaveLength(40);
    expect((await store.read('snapshots')).map((row) => row.source_id)).toEqual(['demo']);
  });

  it('records a failure without touching the data, and lets other sources run', async () => {
    const broken: Adapter = {
      ...withPages(demo),
      manifest: { ...manifest, id: 'broken' },
      probe: async () => {
        throw new Error('HTTP 500 from https://demo.example');
      },
    };
    const reports = await ingest([broken, withPages(demo)], {
      store,
      snapshots,
      repoRoot: REPO_ROOT,
      now: () => new Date(clock),
    });
    expect(reports.map((report) => report.outcome)).toEqual(['failed', 'ok']);
    expect((await store.read('runs')).find((row) => row.source_id === 'broken')?.error).toContain(
      'HTTP 500',
    );
  });

  it('writes nothing at all in a dry run', async () => {
    expect(await run({ dryRun: true })).toMatchObject({ outcome: 'ok', counts: { added: 40 } });
    await expect(readdir(dir)).resolves.toEqual([]);
  });

  it('waits for a daily source to be due', async () => {
    const daily = { ...withPages(demo), manifest: { ...manifest, cadence: 'daily' as const } };
    const at = (hours: number, adapter: Adapter = daily) =>
      ingest([adapter], {
        store,
        snapshots,
        repoRoot: REPO_ROOT,
        now: () => new Date(clock + hours * 3_600_000),
      });
    expect((await at(0))[0]?.outcome).toBe('ok');
    expect((await at(12))[0]?.outcome).toBe('not-due');
    // What the manifest says is saved without waiting for the next check.
    const weekly = { ...daily, manifest: { ...daily.manifest, cadence: 'weekly' as const } };
    expect((await at(13, weekly))[0]?.outcome).toBe('not-due');
    expect(await store.read('sources')).toMatchObject([{ cadence: 'weekly', state: 'live' }]);
    // A new parser does not wait, and does not ask twice either.
    const fixed = { ...daily, parserVersion: '2' };
    expect((await at(1, fixed))[0]?.outcome).toBe('unchanged');
    expect((await at(2, fixed))[0]?.outcome).toBe('not-due');
    expect((await at(23.5, fixed))[0]?.outcome).toBe('unchanged');
  });
});

describe('replay', () => {
  it('rebuilds the same versions, and shows what a new parser would change', async () => {
    await run();
    demo.set(
      demo.entries((e) => (e.id === 'n0' ? { ...e, status: 'proved' } : e)),
      'v2',
    );
    await run();
    const scratch = new RecordStore(path.join(dir, 'scratch'));
    const options = { store, snapshots, scratch };
    expect(await replay([withPages(demo)], options)).toEqual([
      { sourceId: 'demo', snapshots: 2, rebuilt: 41, added: [], removed: [] },
    ]);
    expect(await scratch.read('source_record_versions')).toEqual(
      await store.read('source_record_versions'),
    );
    const fixed: Adapter = {
      ...withPages(demo),
      parse: (item) =>
        withPages(demo)
          .parse(item)
          .map((each) => (each.native_id === 'n1' ? { ...each, title: 'Fixed' } : each)),
    };
    const [report] = await replay([fixed], options);
    expect(report?.added).toHaveLength(1);
    expect(report?.removed).toHaveLength(1);
  });

  it('rebuilds records whose first response was not kept', async () => {
    await run({ snapshots: null });
    demo.set(
      demo.entries((e) => (e.id === 'n0' ? { ...e, status: 'proved' } : e)),
      'v2',
    );
    await run();
    const scratch = new RecordStore(path.join(dir, 'scratch'));
    expect(await replay([withPages(demo)], { store, snapshots, scratch })).toEqual([
      { sourceId: 'demo', snapshots: 1, rebuilt: 40, added: [], removed: [] },
    ]);
  });

  it('refuses a saved response that was damaged', async () => {
    await run();
    const [row] = await store.read('snapshots');
    await snapshots.put(row?.r2_key as string, gzipSync('{"context":{}}\n'));
    const scratch = new RecordStore(path.join(dir, 'scratch'));
    await expect(replay([withPages(demo)], { store, snapshots, scratch })).rejects.toThrow(
      'is damaged',
    );
  });
});

describe('alerts', () => {
  const report = (outcome: SourceReport['outcome'], problems: string[] = []): SourceReport => ({
    sourceId: 'demo',
    outcome,
    problems,
    counts: {},
    notes: [],
    statusChanges: [],
    degraded: false,
  });
  const sync = async (reports: SourceReport[], open: { number: number; title: string }[]) => {
    const calls: { method: string; url: string; body: Record<string, unknown> }[] = [];
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === 'GET') return Response.json(open);
      calls.push({ method: init.method as string, url, body: JSON.parse(init.body as string) });
      return Response.json({});
    });
    await syncAlerts(reports, {
      repository: 'o/r',
      token: 't',
      runUrl: null,
      fetch: fetch as unknown as typeof globalThis.fetch,
    });
    return calls;
  };
  const issue = { number: 4, title: 'Source needs attention: demo' };

  it('opens one issue per broken source, and does not repeat it', async () => {
    const calls = await sync([report('held', ['bad ```` @someone'])], []);
    expect(calls).toMatchObject([{ method: 'POST', body: { title: issue.title } }]);
    expect(calls[0]?.body.body).toContain('`````text\nbad ```` @someone\n`````');
    expect(await sync([report('held')], [issue])).toEqual([]);
  });

  it('closes the issue on recovery, and not merely because nothing was due', async () => {
    expect(await sync([report('unchanged')], [issue])).toMatchObject([
      { method: 'PATCH', url: 'https://api.github.com/repos/o/r/issues/4' },
    ]);
    expect(await sync([report('not-due')], [issue])).toEqual([]);
  });
});

describe('adapters', () => {
  it('finds every source folder, and names the known ones when asked for another', async () => {
    const adapters = await loadAdapters(REPO_ROOT);
    expect(adapters.map((each) => each.manifest.id)).toEqual(
      expect.arrayContaining(['erdos-db', 'formal-conjectures', 'left-to-solve']),
    );
    expect(() => pickAdapters(adapters, ['nope'])).toThrow(/There are: .*erdos-db/);
  });

  it('scaffolds a new one in shadow, and refuses to overwrite it', async () => {
    const folder = await scaffoldAdapter(dir, 'new-source', 'json-api', '2027-01-01');
    expect(await readFile(path.join(folder, 'manifest.ts'), 'utf8')).toContain("state: 'shadow'");
    await expect(scaffoldAdapter(dir, 'new-source', 'git')).rejects.toThrow('EEXIST');
    await expect(scaffoldAdapter(dir, '../x', 'git')).rejects.toThrow('not a source ID');
  });
});
