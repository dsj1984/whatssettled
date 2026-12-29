import { jobsFileSchema } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { isSettledProblem } from '../lib/settled-share.ts';
import { headlineOf, isOpen, leadStatements } from '../lib/status.ts';
import { states } from '../lib/testing.ts';
import { jobsFile } from './build.ts';

const file = jobsFile(states);
const of = (kind: string) => file.jobs.filter((job) => job.kind === kind);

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

  it('look for news on open questions only', () => {
    expect(of('news').length).toBeGreaterThan(0);
    for (const { problem } of of('news')) {
      const rules = leadStatements(states, problem).map((s) => headlineOf(states, s).headline_rule);
      expect(rules.some(isOpen)).toBe(true);
    }
  });

  it('leave out everything about medicine', () => {
    const all = { ...states, medical: new Set(states.problems.keys()) };
    expect(jobsFile(all).jobs).toEqual([]);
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
