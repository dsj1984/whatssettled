import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createHttpClient, GitHubIssues } from '@whatssettled/adapter-kit';
import { reviewPapersSchema } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import {
  createReferenceReader,
  holdsKey,
  orWarn,
  READING_CAP_USD,
  readWritingCharges,
  spentInMonth,
  tellOwner,
} from '@whatssettled/explain';
import { loadAdapters, pickAdapters } from './adapters.ts';
import { syncAlerts } from './alerts.ts';
import { readClaimCuration } from './claims/curation.ts';
import { linkClaims } from './claims/index.ts';
import { derive } from './derive.ts';
import { discover, FEEDS, forgetUnlinkedPapers } from './discover/index.ts';
import { PaperReader } from './discover/reader.ts';
import { createPaperReader } from './discover/reading.ts';
import { discoverState } from './discover/state.ts';
import { ingest, type SourceReport } from './ingest.ts';
import { findLeads } from './leads/index.ts';
import { leadState } from './leads/state.ts';
import { findReviews } from './passages/index.ts';
import { preview } from './preview.ts';
import { replay } from './replay.ts';
import {
  formatClaims,
  formatDerive,
  formatReport,
  formatResolve,
  formatSources,
} from './report.ts';
import { readCuration } from './resolve/curation.ts';
import { resolve } from './resolve/index.ts';
import { answerQueue, isAnswer, showQueue } from './resolve/show-queue.ts';
import { isScaffoldKind, scaffoldAdapter } from './scaffold.ts';
import { GitHub } from './scout/github.ts';
import { Scout } from './scout/index.ts';
import { createJudge } from './scout/judge.ts';
import { proposals, proposalText, propose } from './scout/report.ts';
import { scoutState } from './scout/state.ts';
import { SnapshotFolder } from './snapshot.ts';

const USAGE = `Usage:
  pnpm ingest [source...] [--data dir] [--snapshots dir] [--dry-run] [--force]
              [--accept source]... [--report file]
  pnpm replay [source...] --snapshots dir [--data dir] [--from YYYY-MM-DD]
  pnpm resolve [--data dir]
  pnpm claims [--data dir]
  pnpm discover [--data dir] [--send]
  pnpm scout [--data dir]
  pnpm leads [--data dir] [--batches n]
  pnpm passages <field> [--most n]
  pnpm derive [--data dir]
  pnpm preview --out dir [--data dir]
  pnpm queue [<id> same|variant|different] [--data dir]
  pnpm adapter:new <id> --kind git|json-api|file

resolve matches the saved entries of all sources and gives problems their IDs.
claims attaches claims and the checks of them to those problems.
discover looks for new papers about those problems and collects what the reader said.
With --send it only sends what waits for the reader, which costs money.
scout looks once a month for repositories that could become a source, which costs money.
leads follows once a month the references of the papers that our sources rest on, and keeps
papers that may hold a list of questions. Volunteers' agents judge them. It costs nothing.
passages adds review articles of a field that call something open to curation/review-passages.
Volunteers' agents say whether a question there deserves a page. It costs nothing.
derive computes disagreements, headlines and changes from what is saved.
preview writes a copy where sources in shadow and closed fields have their pages, to look
at them before they are published. Then: pnpm build:db <dir> <file>, and build the site with
SITE_DATABASE=<file>, as an absolute path.
queue shows possible matches that need a person, or saves an answer.

--data defaults to ./data, which is not committed here.
--snapshots keeps every raw response, which a later replay needs.
--accept publishes a run its guards would hold. Look at the report first.`;

const repoRoot = path.resolve(import.meta.dirname, '../../..');

/** Opens and closes issues in the data repository. Does nothing outside of a scheduled run. */
async function alert(reports: readonly SourceReport[]): Promise<void> {
  const { GITHUB_REPOSITORY, GITHUB_RUN_ID, ALERTS_TOKEN } = process.env;
  if (!ALERTS_TOKEN || !GITHUB_REPOSITORY) return;
  const work = syncAlerts(reports, {
    repository: GITHUB_REPOSITORY,
    token: ALERTS_TOKEN,
    runUrl: GITHUB_RUN_ID
      ? `https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`
      : null,
  });
  await orWarn('The alerts were not updated', work);
}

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
        adapters: all,
      })),
    );
  }
  console.log(formatReport(reports));
  if (!values['dry-run']) {
    const sources = formatSources([
      ...all.map((adapter) => adapter.manifest),
      ...FEEDS.map((feed) => feed.manifest),
    ]);
    await writeFile(path.join(values.data, 'SOURCES.md'), sources);
  }
  if (values.report) await writeFile(values.report, JSON.stringify(reports, null, 2));

  if (!values['dry-run']) await alert(reports);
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
    `Wrote ${path.relative(repoRoot, folder)}. Run pnpm install, fill in each TODO, and describe the source in packages/core/src/source-traits.ts.`,
  );
}

function readDataArgs(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { data: { type: 'string', default: 'data' } },
  });
  return { store: new RecordStore(values.data), positionals };
}

async function runResolve(args: string[]): Promise<void> {
  const { store } = readDataArgs(args);
  const adapters = await loadAdapters(repoRoot);
  const curation = await readCuration(repoRoot);
  console.log(formatResolve(await resolve({ store, adapters, curation })));
}

async function runClaims(args: string[]): Promise<void> {
  const { store } = readDataArgs(args);
  const adapters = await loadAdapters(repoRoot);
  const curation = await readClaimCuration(repoRoot);
  console.log(formatClaims(await linkClaims({ store, adapters, curation })));
}

/** An outside service is like any source: when it fails, that is an alert. */
async function attempt(
  sourceId: string,
  unit: string,
  work: () => Promise<number>,
): Promise<SourceReport> {
  const base = { sourceId, notes: [], statusChanges: [], degraded: false };
  try {
    return { ...base, outcome: 'ok', counts: { [unit]: await work() }, problems: [] };
  } catch (error) {
    const problem = error instanceof Error ? error.message : String(error);
    return { ...base, outcome: 'failed', counts: {}, problems: [problem] };
  }
}

async function runDiscover(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      data: { type: 'string', default: 'data' },
      send: { type: 'boolean', default: false },
    },
  });
  const store = new RecordStore(values.data);
  const data = await store.readAll();
  const state = await discoverState.read(store.root);
  const scouted = await scoutState.read(store.root);
  const save = async () => {
    forgetUnlinkedPapers(data, state);
    await store.write('sources', data.sources);
    await store.write('papers', data.papers);
    await store.write('paper_problems', data.paper_problems);
    await store.write('runs', data.runs);
    await discoverState.write(store.root, state);
  };

  const reports: SourceReport[] = [];
  if (!values.send) {
    reports.push(...(await discover({ data, state, adapters: await loadAdapters(repoRoot) })));
    await save();
  }
  if (holdsKey()) {
    const writing = await readWritingCharges(store.root);
    const reader = new PaperReader({
      data,
      state,
      save,
      model: createPaperReader(),
      otherCharges: () => scouted.batches,
      writing: () => writing,
      files: createReferenceReader(createHttpClient({ minIntervalMs: 100 })),
      log: console.log,
    });
    reports.push(
      values.send
        ? await attempt('paper-reader', 'sent', () => reader.send())
        : await attempt('paper-reader', 'read', () => reader.collect()),
    );
    await tellOwner(reader.notices);
  } else console.log('No API key is set, so no paper is read.');
  console.log(formatReport(reports));
  const spent = spentInMonth([...state.batches, ...scouted.batches], new Date());
  console.log(
    `${data.paper_problems.length} links to papers, ${state.leads.length} waiting to be read. Reading cost $${spent.toFixed(3)} of $${READING_CAP_USD} this month.`,
  );
  await alert(reports);
}

async function runScout(args: string[]): Promise<void> {
  const { store } = readDataArgs(args);
  const { ALERTS_TOKEN: token, GITHUB_REPOSITORY: repository } = process.env;
  if (!holdsKey()) {
    console.log('No API key is set, so nothing is searched.');
    return;
  }
  const state = await scoutState.read(store.root);
  const papers = await discoverState.read(store.root);
  const writing = await readWritingCharges(store.root);
  const save = () => scoutState.write(store.root, state);
  const scout = new Scout({
    data: await store.readAll(),
    state,
    save,
    github: new GitHub(createHttpClient({ minIntervalMs: 1000 }), token),
    model: createJudge(),
    otherCharges: () => papers.batches,
    writing: () => writing,
    log: console.log,
  });
  const report = await attempt('source-scout', 'proposed', async () => {
    await scout.collect();
    const fresh = state.judged.filter((each) => !each.reported);
    if (fresh.length > 0) console.log(proposalText(proposals(fresh), fresh.length));
    const proposed =
      token && repository
        ? await propose(state.judged, new Date(), new GitHubIssues({ repository, token }))
        : 0;
    await save();
    await scout.search();
    await scout.send();
    return proposed;
  });
  console.log(formatReport([report]));
  await alert([report]);
}

async function runLeads(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      data: { type: 'string', default: 'data' },
      batches: { type: 'string' },
    },
  });
  const store = new RecordStore(values.data);
  const state = await leadState.read(store.root);
  const report = await attempt('list-leads', 'found', async () => {
    const found = await findLeads({
      data: { positions: await store.read('positions') },
      http: createHttpClient({ minIntervalMs: 120, budgetMs: 15 * 60_000 }),
      state,
      ...(values.batches && { batches: Number(values.batches) }),
      now: new Date(),
    });
    if (found) await leadState.write(store.root, found);
    if (found?.after) console.log(`Goes on after ${found.after}`);
    return found?.leads.length ?? 0;
  });
  console.log(formatReport([report]));
  await alert([report]);
}

async function runPassages(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { most: { type: 'string', default: '100' } },
  });
  const [field] = positionals;
  if (!field) throw new Error(USAGE);
  const file = path.join(repoRoot, 'curation/review-passages', `${field}.json`);
  const papers = existsSync(file)
    ? reviewPapersSchema.parse(JSON.parse(readFileSync(file, 'utf8'))).papers
    : [];
  // A paper that an adapter quotes already is named after its number.
  const quoted = globSync('packages/adapters/*/papers/PMC*.json', { cwd: repoRoot });
  const known = new Set([
    ...papers.map(({ id }) => id),
    ...quoted.map((name) => path.basename(name, '.json')),
  ]);
  const found = await findReviews(
    {
      search: createHttpClient({ minIntervalMs: 10_000 }),
      texts: createHttpClient({ minIntervalMs: 200 }),
      log: console.log,
    },
    field,
    known,
    Number(values.most),
    new Date().getUTCFullYear(),
  );
  const all = { field, papers: [...papers, ...found] };
  writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
  console.log(`Added ${found.length} papers, ${all.papers.length} in all.`);
}

async function runDerive(args: string[]): Promise<void> {
  console.log(formatDerive(await derive(readDataArgs(args).store)));
}

async function runPreview(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: { data: { type: 'string', default: 'data' }, out: { type: 'string' } },
  });
  if (!values.out) throw new Error('--out must name a new folder for the copy');
  const report = await preview({
    from: new RecordStore(values.data),
    shadow: new RecordStore(path.join(values.data, 'shadow')),
    to: new RecordStore(values.out),
    adapters: await loadAdapters(repoRoot),
    curation: await readCuration(repoRoot),
    claims: await readClaimCuration(repoRoot),
  });
  console.log(formatResolve(report));
}

async function runQueue(args: string[]): Promise<void> {
  const { store, positionals } = readDataArgs(args);
  const [id, answer] = positionals;
  if (id === undefined) {
    console.log(await showQueue(store));
    return;
  }
  if (!isAnswer(answer)) throw new Error(USAGE);
  const { record, statement } = await answerQueue(store, repoRoot, id, answer);
  console.log(`Saved in curation/matches.yaml: ${record} and ${statement} are ${answer}.`);
}

const [command, ...rest] = process.argv.slice(2);
try {
  if (command === 'ingest') await runIngest(rest);
  else if (command === 'replay') await runReplay(rest);
  else if (command === 'resolve') await runResolve(rest);
  else if (command === 'claims') await runClaims(rest);
  else if (command === 'discover') await runDiscover(rest);
  else if (command === 'scout') await runScout(rest);
  else if (command === 'leads') await runLeads(rest);
  else if (command === 'passages') await runPassages(rest);
  else if (command === 'derive') await runDerive(rest);
  else if (command === 'preview') await runPreview(rest);
  else if (command === 'queue') await runQueue(rest);
  else if (command === 'new') await runNew(rest);
  else throw new Error(USAGE);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
