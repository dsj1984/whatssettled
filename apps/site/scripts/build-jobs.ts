import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { type ListLeads, listLeadsSchema, reviewPapersSchema } from '@whatssettled/core';
import { jobsFile, samplesFile } from '../src/jobs/build.ts';
import { queueFile, ringJobs } from '../src/jobs/queue.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

const AUDIT = new URL('../../../docs/design/data-source-audit.md', import.meta.url);

const ADAPTERS = new URL('../../../packages/adapters/', import.meta.url);
const REVIEWS = new URL('../../../curation/review-passages/', import.meta.url);

/** `LEADS_FILE` is state/list-leads.json of the data repository. Before its first search there is none. */
function leads(): { leads?: ListLeads } {
  const path = process.env.LEADS_FILE;
  return path && existsSync(path)
    ? { leads: listLeadsSchema.parse(JSON.parse(readFileSync(path, 'utf8'))) }
    : {};
}

/** The papers that our sources copy from have a file each, and most of those say the title. */
function paperTitles(): string[] {
  return readdirSync(ADAPTERS, { recursive: true, encoding: 'utf8' })
    .filter((path) => /^[^/]+\/(?:papers|answers|results)\/[^/]+\.json$/.test(path))
    .flatMap((path) => {
      const file: unknown = JSON.parse(readFileSync(new URL(path, ADAPTERS), 'utf8'));
      const hasTitle = typeof file === 'object' && file !== null && 'title' in file;
      return hasTitle && typeof file.title === 'string' ? [file.title] : [];
    });
}

/** The small jobs for volunteers' agents. apps/my reads this file every hour. */
export async function buildJobs(): Promise<void> {
  const file = jobsFile(siteIndex(), {
    ...leads(),
    audit: readFileSync(AUDIT, 'utf8'),
    papers: paperTitles(),
    reviews: readdirSync(REVIEWS).map((name) =>
      reviewPapersSchema.parse(JSON.parse(readFileSync(new URL(name, REVIEWS), 'utf8'))),
    ),
  });
  const samples = samplesFile(siteIndex());
  // Published again, so that the next build has them when the portal does not answer.
  const { volunteers } = siteIndex();
  await writeFiles([
    ['data/jobs.json', JSON.stringify(file)],
    ['data/queue.json', JSON.stringify(queueFile(siteIndex(), file.jobs))],
    ...ringJobs(file.jobs).map((ring, i): [string, string] => [
      `data/queue-${i + 1}.json`,
      JSON.stringify(ring),
    ]),
    ['data/job-samples.json', JSON.stringify(samples)],
    ['data/volunteers.json', JSON.stringify({ license: 'CC BY 4.0', results: volunteers })],
  ]);
  console.log(`${samples.years.length} years and ${samples.proofs.length} proofs can be tests`);
  console.log(`Picked ${file.jobs.length} jobs for volunteers`);
}
