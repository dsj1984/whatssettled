import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Adapter } from '@whatssettled/adapter-kit';
import { versionNumber } from '@whatssettled/core';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadAdapters } from '../adapters.ts';
import { linkClaims } from '../claims/index.ts';
import { derive } from '../derive.ts';
import { ingest } from '../ingest.ts';
import { placeOf } from './findings.ts';
import { resolve } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const IDS = ['crossref', 'flora', 'fred', 'openalex'];
const all = (await loadAdapters(REPO_ROOT)).filter(({ manifest }) => IDS.includes(manifest.id));
const fixture = (name: string) =>
  readFileSync(path.join(REPO_ROOT, 'packages/adapters', name), 'utf8');

/** A paper of social psychology that a retraction, a warning or a change can be tried on. */
const PAPER = '10.1177/0956797611432497';

let folder: string;
let store: RecordStore;
let day: number;
let answers: Record<string, string>;

/** Stands in for the four sites. */
const http = {
  get: async (url: string) => {
    const { host, pathname } = new URL(url);
    const deposit = pathname.split('/').at(-1);
    const body =
      host === 'zenodo.org' && !pathname.includes('/files/')
        ? `<link rel="canonical" href="https://zenodo.org/records/${Number(deposit) + day}">`
        : answers[pathname.split('/').at(-2) ?? ''] || answers[host];
    if (body === undefined) throw new Error(`Nobody expected ${url}`);
    return { status: 200, body, etag: null };
  },
};

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'findings-'));
  store = new RecordStore(folder);
  day = 0;
  answers = {
    'flora.csv': fixture('flora/fixtures/flora.csv'),
    'fred.csv': fixture('fred/fixtures/fred.csv'),
    'api.openalex.org': fixture('openalex/fixtures/works.json'),
    'api.crossref.org': JSON.stringify({ message: { items: [] } }),
  };
});
afterEach(() => rm(folder, { recursive: true }));

function notice(type: string, on: string, doi = PAPER): string {
  const update = { type, DOI: '10.1/notice', source: 'publisher' };
  const item = {
    DOI: doi,
    title: ['Is It Light or Dark?'],
    publisher: 'A Publisher',
    'updated-by': [{ ...update, updated: { 'date-time': `${on}T00:00:00Z` } }],
  };
  return JSON.stringify({ message: { items: [item] } });
}

/** One whole run of the pipeline, a week after the last. */
async function run(states: Readonly<Record<string, 'live' | 'hidden'>> = {}) {
  day += 7;
  const now = () => new Date(Date.UTC(2027, 0, 1 + day, 6));
  const adapters: Adapter[] = all.map((adapter) => ({
    ...adapter,
    manifest: { ...adapter.manifest, state: states[adapter.manifest.id] ?? 'live' },
  }));
  const reports = await ingest(adapters, {
    store,
    snapshots: null,
    repoRoot: REPO_ROOT,
    context: () => ({ http }),
    accept: new Set(IDS),
    now,
  });
  expect(reports.map(({ outcome }) => outcome)).not.toContain('failed');
  const resolved = await resolve({ store, adapters, curation: { featured: [], answers: [] }, now });
  const claims = await linkClaims({ store, adapters, curation: { actors: [], links: [] }, now });
  await derive(store, now());
  return { resolved, claims, data: await store.readAll() };
}
type Run = Awaited<ReturnType<typeof run>>;

function findingOf({ data }: Run, doi = PAPER) {
  const alias = data.aliases.find((row) => row.alias === doi);
  const problem = data.problems.find((row) => row.id === alias?.problem_id);
  const statement = data.statements.find((row) => row.problem_id === problem?.id);
  const wordings = data.statement_versions
    .filter((row) => row.statement_id === statement?.id)
    .sort((a, b) => versionNumber(a) - versionNumber(b));
  const status = data.statement_status.find((row) => row.statement_id === statement?.id);
  return { problem, statement, wordings, status };
}

describe('findings, from the sources to the headline', () => {
  it('gives a repeated paper a page with its repeats, and changes nothing the second time', async () => {
    const first = await run();
    const { problem, wordings, status } = findingOf(first);
    expect(problem?.title).toMatch(/^Is It Light or Dark/);
    expect(wordings).toHaveLength(1);
    expect(status).toMatchObject({
      headline_rule: 'E4',
      headline_text: 'Reported, but a repeat study did not find it.',
    });
    expect(first.claims.byRule).toEqual({ A8: first.resolved.findings.listed });

    const second = await run();
    for (const table of ['problems', 'statements', 'statement_versions', 'evidence'] as const) {
      expect(second.data[table]).toEqual(first.data[table]);
    }
    expect(second.data.assertions).toEqual(first.data.assertions);
  });

  it('gives papers about health a page too', async () => {
    const { data } = await run();
    expect(data.fields.some((row) => row.id === 'medicine')).toBe(true);
    expect(data.fields.every((row) => row.tier === 'empirical')).toBe(true);
  });

  it('follows a warning, a retraction and a notice that was taken back', async () => {
    answers['api.crossref.org'] = notice('expression_of_concern', '2025-02-03');
    expect(findingOf(await run()).status?.headline_text).toContain('warned readers');
    answers['api.crossref.org'] = notice('retraction', '2026-02-03');
    expect(findingOf(await run()).status?.headline_rule).toBe('E1');
    answers['api.crossref.org'] = JSON.stringify({ message: { items: [] } });
    // A source has to leave something out twice before it counts as gone.
    await run();
    await run();
    expect(findingOf(await run()).status?.headline_rule).toBe('E4');
  });

  it('does not count a repeat study that was retracted itself, and says so beside it', async () => {
    await run();
    const repeatOf = ({ data }: Run) => {
      const finding = findingOf({ data } as Run);
      const link = data.claim_statements.find((row) =>
        row.statement_version_id.startsWith(`${finding.statement?.id}.`),
      );
      // The paper itself is evidence for the claim too.
      return data.evidence.find(
        (row) => row.claim_id === link?.claim_id && row.details_json.repeat !== undefined,
      );
    };
    const report = '10.1027/1864-9335/a000191';
    answers['api.crossref.org'] = notice('retraction', '2026-02-03', report);
    const after = await run();
    expect(findingOf(after).status?.headline_rule).toBe('E9');
    expect(repeatOf(after)?.details_json.notice).toEqual({
      value: 'retracted',
      on: '2026-02-03',
      url: 'https://doi.org/10.1/notice',
    });
    expect(after.claims.unknown).toEqual([]);
    answers['api.crossref.org'] = JSON.stringify({ message: { items: [] } });
    await run();
    await run();
    const again = await run();
    expect(findingOf(again).status?.headline_rule).toBe('E4');
    expect(repeatOf(again)?.details_json).not.toHaveProperty('notice');
  });

  it('drops a pair that FORRT corrects', async () => {
    await run();
    const list = answers['flora.csv'] ?? '';
    const row = list.indexOf(PAPER);
    answers['flora.csv'] = list.slice(0, row) + list.slice(row).replace(',failed,', ',successful,');
    const after = await run();
    expect(findingOf(after).status?.headline_rule).toBe('E5');
  });

  it('goes back to the words it had when FORRT takes a description away', async () => {
    const doi = '10.1177/0956797620939054';
    const list = answers['fred.csv'] ?? '';
    const words = async () => findingOf(await run(), doi).wordings;
    answers['fred.csv'] = list.replaceAll(doi, '10.1/another');
    const [title] = await words();
    answers['fred.csv'] = list;
    expect((await words()).at(-1)?.context_json.basis).toBe('description');
    answers['fred.csv'] = list.replaceAll(doi, '10.1/another');
    // It has to be missing twice.
    await run();
    const after = await words();
    expect(after.map((row) => row.id.split('.')[1])).toEqual(['v2', 'v3']);
    expect(after.at(-1)?.body).toBe(title?.body);
    expect(new Set(after.map((row) => row.norm_hash)).size).toBe(after.length);
  });

  it('takes every page down when FORRT is hidden, and brings them back', async () => {
    const before = await run();
    const hidden = await run({ flora: 'hidden' });
    expect(hidden.resolved.findings.listed).toBe(0);
    expect(hidden.data.problems.filter((row) => row.lifecycle === 'active')).toEqual([]);
    expect(hidden.data.problems).toHaveLength(before.data.problems.length);
    expect((await run()).data.problems).toEqual(before.data.problems);
  });

  it('forgets a retraction when Crossref is hidden', async () => {
    answers['api.crossref.org'] = notice('retraction', '2026-02-03');
    expect(findingOf(await run()).status?.headline_rule).toBe('E1');
    expect(findingOf(await run({ crossref: 'hidden' })).status?.headline_rule).toBe('E4');
  });

  it('keeps the number of a page that is taken down, and brings it back', async () => {
    const before = findingOf(await run());
    const works = answers['api.openalex.org'] ?? '';
    // OpenAlex moves everything to medicine.
    answers['api.openalex.org'] = works.replaceAll(/fields\/\d+/g, 'fields/27');
    expect(findingOf(await run()).problem).toMatchObject({
      id: before.problem?.id,
      lifecycle: 'removed',
    });
    answers['api.openalex.org'] = works;
    expect(findingOf(await run()).problem).toEqual(before.problem);
  });

  it('has no page about a dose in a medical subject, and has one elsewhere', async () => {
    const renamed = 'Is It a Matter of Dose? Recalling';
    answers['flora.csv'] = (answers['flora.csv'] ?? '').replaceAll(
      'Is It Light or Dark? Recalling',
      renamed,
    );
    expect(findingOf(await run()).problem).toMatchObject({ lifecycle: 'active' });
    // OpenAlex moves everything to clinical psychology.
    answers['api.openalex.org'] = (answers['api.openalex.org'] ?? '')
      .replaceAll(/\/fields\/\d+/g, '/fields/32')
      .replaceAll(/\/subfields\/\d+/g, '/subfields/3203');
    const after = await run();
    expect(findingOf(after).problem).toMatchObject({ lifecycle: 'removed' });
    expect(after.resolved.findings.heldBack['doses, or what to take']).toBe(1);
  });
});

describe('the field of a paper', () => {
  const subject = (field: string, subfield = `${field}01`, name = `Subject ${subfield}`) => ({
    field,
    subfield,
    name,
  });
  const fieldIds = (...subjects: ReturnType<typeof subject>[]) => {
    const place = placeOf(subjects, ['empirical']);
    return 'heldBack' in place ? place.heldBack : place.rows.map((row) => row.id);
  };

  it('is not materials when a paper is about a medical subject too', () => {
    const biomaterials = subject('25', '2502');
    expect(fieldIds(biomaterials)).toEqual([
      'biomedical-engineering',
      'biomedical-engineering/biomaterials',
    ]);
    expect(fieldIds(biomaterials, subject('27'))).toBe('another field');
    expect(fieldIds(biomaterials, subject('13', '1306'))[0]).toBe('cancer');
  });

  it('is its best subject in a field that is open', () => {
    expect(fieldIds(subject('32', '3207'))).toEqual(['psychology', 'psychology/social-psychology']);
    expect(fieldIds(subject('12', '1202'), subject('33', '3312'))[0]).toBe('sociology');
  });

  it('stays in genetics or neuroscience when medicine is a second subject', () => {
    expect(fieldIds(subject('28', '2809'), subject('27'))[0]).toBe('neuroscience');
    expect(fieldIds(subject('13', '1312'), subject('13', '1306'))[0]).toBe('biology');
  });

  it('is psychology for cognitive neuroscience', () => {
    expect(fieldIds(subject('28', '2805', 'Cognitive Neuroscience'))).toEqual([
      'psychology',
      'psychology/cognitive-neuroscience',
    ]);
  });

  it('is mental health when that comes first, even beside psychology', () => {
    expect(fieldIds(subject('27', '2738'), subject('32', '3207'))[0]).toBe('mental-health');
  });

  it('is medicine and not engineering when a paper is about both', () => {
    const biomedical = subject('22', '2204');
    expect(fieldIds(biomedical)[0]).toBe('biomedical-engineering');
    expect(fieldIds(biomedical, subject('27', '2705'))[0]).toBe('medicine');
  });

  it('is the narrower of two subjects when the first is a broad one', () => {
    expect(fieldIds(subject('32', '3204'))[0]).toBe('psychology');
    expect(fieldIds(subject('32', '3204'), subject('33', '3304'))).toEqual(['education']);
    expect(fieldIds(subject('33', '3312'), subject('32', '3207'))[0]).toBe('sociology');
    expect(fieldIds(subject('33', '3312'), subject('33', '3320'))).toEqual([
      'law-and-politics',
      'law-and-politics/politics',
    ]);
  });

  it('is held back in a field that is not open', () => {
    const catalysis = [subject('15', '1503')];
    expect(placeOf(catalysis, ['empirical'], (field) => field !== '15')).toEqual({
      heldBack: 'another field',
    });
    expect(fieldIds(...catalysis)[0]).toBe('chemical-engineering');
    // Statistics is open, for theorems.
    expect(fieldIds(subject('26', '2613'))).toBe('another field');
    expect(fieldIds()).toBe('no subject known');
  });

  it('is held back when a paper on farming or the environment is about health too', () => {
    expect(fieldIds(subject('23', '2303', 'Ecology'))[0]).toBe('ecology');
    expect(fieldIds(subject('23', '2303', 'Ecology'), subject('23', '2307'))).toBe('another field');
    expect(fieldIds(subject('11', '1102'), subject('27'))).toBe('another field');
  });
});
