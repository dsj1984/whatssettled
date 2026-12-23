import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const ci = parse(read('.github/workflows/ci.yml')) as {
  jobs: Record<string, { name?: string; needs?: string[] }>;
};
const agentrc = JSON.parse(read('.agentrc.json')) as {
  github: { branchProtection: { requiredChecks: { name: string }[] } };
};

describe('the ci-required merge gate', () => {
  it('waits for every other CI job', () => {
    const others = Object.keys(ci.jobs).filter((job) => job !== 'ci-required');

    expect(others.length).toBeGreaterThan(0);
    expect(ci.jobs['ci-required']?.needs?.toSorted()).toEqual(others.toSorted());
  });

  it('is the only check branch protection requires', () => {
    const required = agentrc.github.branchProtection.requiredChecks.map((check) => check.name);

    expect(required).toEqual([ci.jobs['ci-required']?.name]);
  });
});
