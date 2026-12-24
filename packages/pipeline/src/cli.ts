import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { RecordStore } from '@whatssettled/core/record-store';
import { loadAdapters, pickAdapters } from './adapters.ts';
import { syncAlerts } from './alerts.ts';
import { ingest, type SourceReport } from './ingest.ts';
import { replay } from './replay.ts';
import { formatReport, formatSources } from './report.ts';
import { isScaffoldKind, scaffoldAdapter } from './scaffold.ts';
import { SnapshotFolder } from './snapshot.ts';

const USAGE = `Usage:
  pnpm ingest [source...] [--data dir] [--snapshots dir] [--dry-run] [--force]
              [--accept source]... [--report file]
  pnpm replay [source...] --snapshots dir [--data dir] [--from YYYY-MM-DD]
  pnpm adapter:new <id> --kind git|json-api|file

--data defaults to ./data, which is not committed here.
--snapshots keeps every raw response, which a later replay needs.
--accept publishes a run its guards would hold. Look at the report first.`;

const repoRoot = path.resolve(import.meta.dirname, '../../..');

async function runIngest(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      data: { type: 'string', default: 'data' },
      snapshots: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      accept: { type: 'string', multiple: true, default: [] },
      report: { type: 'string' },
    },
  });
  const all = await loadAdapters(repoRoot);
  const adapters = pickAdapters(all, positionals);
  const accept = new Set(values.accept.filter(Boolean));
  pickAdapters(adapters, [...accept]);

  // A source in shadow is kept in a store of its own, so nothing can publish it by accident.
  const groups = [
    { root: values.data, shadow: false },
    { root: path.join(values.data, 'shadow'), shadow: true },
  ];
  const reports: SourceReport[] = [];
  for (const { root, shadow } of groups) {
    const members = adapters.filter((each) => (each.manifest.state === 'shadow') === shadow);
    if (members.length === 0) continue;
    reports.push(
      ...(await ingest(members, {
        store: new RecordStore(root),
        snapshots: values.snapshots ? new SnapshotFolder(values.snapshots) : null,
        repoRoot,
        force: values.force,
        accept,
        dryRun: values['dry-run'],
      })),
    );
  }
  console.log(formatReport(reports));
  if (!values['dry-run']) {
    const sources = formatSources(all.map((adapter) => adapter.manifest));
    await writeFile(path.join(values.data, 'SOURCES.md'), sources);
  }
  if (values.report) await writeFile(values.report, JSON.stringify(reports, null, 2));

  const { GITHUB_REPOSITORY, GITHUB_RUN_ID, ALERTS_TOKEN } = process.env;
  if (ALERTS_TOKEN && GITHUB_REPOSITORY && !values['dry-run']) {
    await syncAlerts(reports, {
      repository: GITHUB_REPOSITORY,
      token: ALERTS_TOKEN,
      runUrl: GITHUB_RUN_ID
        ? `https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`
        : null,
    });
  }
  // One broken source is an alert. Every source broken is a broken pipeline.
  const ran = reports.filter((report) => report.outcome !== 'not-due');
  if (ran.length > 0 && ran.every((report) => report.outcome === 'failed')) process.exitCode = 1;
}

async function runReplay(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      data: { type: 'string', default: 'data' },
      snapshots: { type: 'string' },
      from: { type: 'string' },
    },
  });
  if (!values.snapshots) throw new Error('--snapshots must name the folder of saved responses');
  const scratch = await mkdtemp(path.join(tmpdir(), 'whatssettled-replay-'));
  const reports = await replay(pickAdapters(await loadAdapters(repoRoot), positionals), {
    store: new RecordStore(values.data),
    snapshots: new SnapshotFolder(values.snapshots),
    scratch: new RecordStore(scratch),
    ...(values.from ? { from: values.from } : {}),
  });
  for (const report of reports) {
    console.log(
      `${report.sourceId}: ${report.snapshots} snapshots, ${report.rebuilt} versions rebuilt, ${report.added.length} only in the replay, ${report.removed.length} only on record`,
    );
    for (const id of report.added.slice(0, 20)) console.log(`  + ${id}`);
    for (const id of report.removed.slice(0, 20)) console.log(`  - ${id}`);
  }
  console.log(`Rebuilt records are in ${scratch}`);
}

async function runNew(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { kind: { type: 'string', default: '' } },
  });
  const [id] = positionals;
  if (!id || !isScaffoldKind(values.kind)) throw new Error(USAGE);
  const folder = await scaffoldAdapter(repoRoot, id, values.kind);
  console.log(
    `Wrote ${path.relative(repoRoot, folder)}. Run pnpm install, then fill in each TODO.`,
  );
}

const [command, ...rest] = process.argv.slice(2);
try {
  if (command === 'ingest') await runIngest(rest);
  else if (command === 'replay') await runReplay(rest);
  else if (command === 'new') await runNew(rest);
  else throw new Error(USAGE);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
