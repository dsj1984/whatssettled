import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const directory = new URL('../.github/workflows/', import.meta.url);

interface Job {
  uses?: string;
  environment?: string | { name: string };
}

const workflows = readdirSync(directory).map((file) => ({
  file,
  content: parse(readFileSync(new URL(file, directory), 'utf8')) as {
    on: Record<string, unknown>;
    jobs: Record<string, Job>;
  },
}));

const withSecrets = workflows.flatMap(({ file, content }) =>
  Object.entries(content.jobs)
    .filter(([, job]) => JSON.stringify(job).includes('secrets.'))
    .map(([name, job]) => ({ file, name, job, triggers: Object.keys(content.on) })),
);

describe('jobs that get a secret', () => {
  it('are found', () => {
    expect(withSecrets.length).toBeGreaterThan(5);
  });

  it.each(withSecrets)('$file, $name: only from main', ({ job, triggers }) => {
    const { environment } = job;

    expect(typeof environment === 'string' ? environment : environment?.name).toBe('production');
    expect(triggers).not.toContain('pull_request');
    expect(triggers).not.toContain('pull_request_target');
  });
});
