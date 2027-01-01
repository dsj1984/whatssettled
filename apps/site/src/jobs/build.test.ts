import { type Job, jobsFileSchema, samePage, samplesFileSchema } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { indexDataset } from '../lib/dataset.ts';
import { newestKnown } from '../lib/known-news.ts';
import { isSettledProblem } from '../lib/settled-share.ts';
import { headlineOf, isOpen, leadStatements } from '../lib/status.ts';
import { states } from '../lib/testing.ts';
import { jobsFile, samplesFile } from './build.ts';
import { withPriority } from './priority.ts';

const file = jobsFile(states);
const of = (kind: string) =>
  file.jobs.flatMap((job) => (job.problem !== null && job.kind === kind ? [job] : []));

describe('the jobs for volunteers', () => {
  it('fit the published schema, each with an ID of its own', () => {
    expect(jobsFileSchema.parse(file)).toEqual(file);
    expect(new Set(file.jobs.map(({ id }) => id)).size).toBe(file.jobs.length);
  });

  it('ask for the year of settled questions only', () => {
    expect(of('year').length).toBeGreaterThan(0);
    for (const { problem: id } of of('year')) {
      const problem = states.problems.get(id);
      expect(problem && isSettledProblem(states, problem)).toBe(true);
    }
  });

  it('say which help most, in the order that each kind has', () => {
    expect(file.jobs.every(({ priority }) => priority)).toBe(true);
    expect(of('news')[0]?.priority).toBe(1);
    const many = Array.from({ length: 1001 }, () => of('explain')[0] ?? of('news')[0]) as Job[];
    const ranked = withPriority(many, new Map());
    const all = ranked.map(({ priority }) => priority ?? 0);
    expect(all).toEqual(all.toSorted((a, b) => a - b));
    const [year] = of('year') as [Job & { problem: string }];
    expect(withPriority([year], new Map([[year.problem, 5000]]))[0]?.priority).toBe(4);
  });

  it('look for news on open questions only', () => {
    expect(of('news').length).toBeGreaterThan(0);
    for (const { problem } of of('news')) {
      const rules = leadStatements(states, problem).map((s) => headlineOf(states, s).headline_rule);
      expect(rules.some(isOpen)).toBe(true);
    }
  });

  it('only explain where it is about medicine', () => {
    const all = { ...states, medical: new Set(states.problems.keys()) };
    const others = jobsFile(all).jobs.filter(({ problem }) => problem !== null);
    expect(others.filter(({ kind }) => kind !== 'explain')).toEqual([]);
  });

  it('check the proofs whose statement nobody has compared with the question', () => {
    const [id = '', row] =
      [...states.positionsByStatement].flatMap(([key, rows]) =>
        rows[0] &&
        [...states.problems.keys()].some((p) => leadStatements(states, p).some((s) => s.id === key))
          ? [[key, rows[0]] as const]
          : [],
      )[0] ?? [];
    if (!row) throw new Error('The sample has no position on a main part.');
    const positions = new Map(states.positionsByStatement);
    positions.set(id, [
      {
        ...row,
        source_id: 'left-to-solve',
        original_word: 'Proof accepted · statement being verified',
        source_url: 'https://lefttosolve.com/p/mo-165582',
      },
    ]);
    const jobs = jobsFile({ ...states, positionsByStatement: positions }).jobs;
    expect(jobs.filter(({ kind }) => kind === 'claim')).toMatchObject([
      { id: 'claim-mo-165582', entry: 'mo-165582' },
    ]);
  });
});

it('stops asking for a year once two agents found it', () => {
  const [job] = of('year');
  if (!job) throw new Error('The sample asks for no year.');
  const { asOf } = states;
  const found = {
    job: job.id,
    problem: job.problem,
    answers: 2,
    decided_at: '2026-12-29T00:00:00Z',
    kind: 'year' as const,
    year: 1994,
    year_published: 1994,
    source_url: 'https://example.org/paper',
  };
  const years = (is_quote_found: boolean) =>
    jobsFile(
      indexDataset(states.data, {
        asOf,
        sample: true,
        volunteers: [{ ...found, is_quote_found }],
      }),
    ).jobs.map(({ id }) => id);
  expect(years(false)).toContain(job.id);
  expect(years(true)).not.toContain(job.id);
});

describe('the explanations that are missing', () => {
  const id = 'P2';
  const [record] = states.data.source_record_versions;
  if (!record) throw new Error('The sample has no source record.');
  /** With a source for its wording, which the invented problems have not. */
  const indexWith = (explanations: typeof states.data.explanations) =>
    indexDataset(
      {
        ...states.data,
        explanations,
        statement_versions: states.data.statement_versions.map((version) =>
          version.statement_id === 'S2'
            ? { ...version, source_record_version_id: record.id }
            : version,
        ),
      },
      { asOf: states.asOf, sample: true },
    );
  const jobsWith = (explanations: typeof states.data.explanations) =>
    jobsFile(indexWith(explanations)).jobs.filter(({ kind }) => kind === 'explain');
  const none = states.data.explanations;

  it('are asked for with the wording, its source, and whether the exact question is missing', () => {
    const jobs = jobsWith(none);
    expect(jobs).toMatchObject([{ problem: id, based_on: ['S2.v1'], exact: true }]);
    expect(jobs[0]?.id).toMatch(/^explain-P2-[0-9a-f]{8}$/);
  });

  it.each([
    ['ai_checked', 0],
    ['withdrawn', 0],
    ['out_of_date', 1],
  ] as const)('are %s: %i', (state, count) => {
    const [row] = none;
    if (!row) throw new Error('The sample has no explanation.');
    const written = { ...row, id: `${id}.en.v1`, problem_id: id, state };
    expect(jobsWith([...none, written])).toHaveLength(count);
  });
});

it('marks explanations about medicine, and gives no line of ours with them', () => {
  const all = { ...states, medical: new Set(states.problems.keys()) };
  const marks = (index: typeof states) =>
    jobsFile(index).jobs.flatMap((job) => (job.kind === 'explain' ? [job.health] : []));
  expect(marks(states)).not.toContain(true);
  expect(marks(all)).not.toContain(false);
  for (const job of jobsFile(all).jobs) expect(job.question).toBeNull();
});

it('asks for explanations of findings too, each linked to its paper by name', () => {
  const [record] = states.data.source_record_versions;
  if (!record) throw new Error('The sample has no source record.');
  // The invented findings have no source for their wording.
  const statement_versions = states.data.statement_versions.map((version) => ({
    ...version,
    source_record_version_id: version.source_record_version_id ?? record.id,
  }));
  const index = indexDataset(
    { ...states.data, statement_versions },
    { asOf: states.asOf, sample: true },
  );
  const findings = jobsFile(index).jobs.flatMap((job) =>
    job.kind === 'explain' && job.about === 'finding' ? [job] : [],
  );
  expect(findings.length).toBeGreaterThan(0);
  for (const { source, title } of findings) expect(source.name).toBe(title);
});

describe('the jobs whose answer we know', () => {
  it('fit their schema and are never real jobs too', () => {
    const samples = samplesFile(states);
    expect(samplesFileSchema.parse(samples)).toEqual(samples);
    const real = new Set(file.jobs.map(({ id }) => id));
    for (const { id } of [...samples.years.map(({ job }) => job), ...samples.proofs]) {
      expect(real.has(id)).toBe(false);
    }
  });

  it('leave out everything about medicine', () => {
    const all = { ...states, medical: new Set(states.problems.keys()) };
    expect(samplesFile(all)).toMatchObject({ years: [], proofs: [] });
  });
});

it('asks for news only from after what the page tells already', () => {
  const since = new Map(of('news').map((job) => [job.problem, 'since' in job ? job.since : '']));
  const told = [...since.keys()].flatMap((id) => {
    const day = newestKnown(states, id);
    return day && day >= '2025-01-01' ? [[id, day] as const] : [];
  });
  expect(told).not.toEqual([]);
  for (const [id, day] of told) expect((since.get(id) ?? '') > day).toBe(true);
});

describe('the jobs that look for more sources', () => {
  const lead = {
    id: 'W12',
    title: 'Fifty open questions in botany',
    url: 'https://doi.org/10.1000/fifty',
    year: 2024,
    license: 'CC-BY-4.0',
    fields: ['ecology'],
    found: 'cited' as const,
  };
  const leads = { searched_at: null, after: null, leads: [lead] };
  const all = jobsFile(states, {
    leads,
    papers: ['Open questions of the fungi of Europe'],
    audit:
      'Left out: [a list](https://www.Example.org/list/), [23 unsolved problems in hydrology](https://iahs.example/), [lists](https://www.nhtsa.gov/).',
  });
  const jobs = all.jobs.flatMap((job) => (job.kind === 'source' ? [job] : []));

  it('ask for what a subject has least of, and say what we know there', () => {
    const [first] = jobs;
    expect(first).toMatchObject({ way: 'search', priority: 1, problem: null });
    for (const way of ['search', 'links', 'judge']) {
      expect(jobs.some((job) => job.way === way)).toBe(true);
    }
  });

  it('hand each paper that our papers lead to on to an agent', () => {
    expect(jobs.find(({ way }) => way === 'judge')).toMatchObject({
      id: 'source-w12',
      page: { name: lead.title, url: lead.url },
    });
  });

  it('come with every list that we read or left out', () => {
    expect(all.known_lists).toContain('example.org/list');
    expect(all.known_lists).toContain('iahs.example/*');
    expect(all.known_lists).not.toContain('nhtsa.gov/*');
    expect(all.known_titles).toContain('23 unsolved problems in hydrology');
    expect(all.known_titles).toContain('open questions of the fungi of europe');
    expect(all.known_titles).not.toContain('a list');
    for (const { home_url } of states.sources.values()) {
      expect(all.known_lists).toContain(samePage(home_url));
    }
  });
});

it('hands out a review once, and never one that we quote already', () => {
  const quoted = states.data.positions.find(({ source_url }) => source_url.includes('doi.org/10.'));
  const paper = {
    id: 'PMC1',
    doi: '10.1000/voices',
    title: 'Voices of machines',
    authors: 'Wu and Cai',
    published: '2026-04-14',
    license: 'CC-BY-4.0',
    summary: 'We review voices.',
    passages: ['Whether voices differ remains an open question.'],
  };
  const papers = [paper];
  if (quoted) papers.push({ ...paper, id: 'PMC2', doi: samePage(quoted.source_url) });
  const { jobs } = jobsFile(states, { reviews: [{ field: 'nowhere', papers }] });
  expect(jobs.filter(({ kind }) => kind === 'passage')).toEqual([
    expect.objectContaining({ id: 'passage-pmc1', problem: null, fields: [], priority: 2, paper }),
  ]);
});
