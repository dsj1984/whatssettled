import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { type ListLeads, listLeadsSchema, reviewPapersSchema } from '@whatssettled/core';
import { jobsFile, samplesFile } from '../src/jobs/build.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

const AUDIT = new URL('../../../docs/design/data-source-audit.md', import.meta.url);

const REVIEWS = new URL('../../../curation/review-passages/', import.meta.url);

/** `LEADS_FILE` is state/list-leads.json of the data repository. Before its first search there is none. */
function leads(): { leads?: ListLeads } {
  const path = process.env.LEADS_FILE;
  return path && existsSync(path)
    ? { leads: listLeadsSchema.parse(JSON.parse(readFileSync(path, 'utf8'))) }
    : {};
}

/** The small jobs for volunteers' agents. apps/my reads this file every hour. */
export async function buildJobs(): Promise<void> {
  const file = jobsFile(siteIndex(), {
    ...leads(),
    audit: readFileSync(AUDIT, 'utf8'),
    reviews: readdirSync(REVIEWS).map((name) =>
      reviewPapersSchema.parse(JSON.parse(readFileSync(new URL(name, REVIEWS), 'utf8'))),
    ),
  });
  const samples = samplesFile(siteIndex());
  // Published again, so that the next build has them when the portal does not answer.
  const { volunteers } = siteIndex();
  await writeFiles([
    ['data/jobs.json', JSON.stringify(file)],
    ['data/job-samples.json', JSON.stringify(samples)],
    ['data/volunteers.json', JSON.stringify({ license: 'CC BY 4.0', results: volunteers })],
  ]);
  console.log(`${samples.years.length} years and ${samples.proofs.length} proofs can be tests`);
  console.log(`Picked ${file.jobs.length} jobs for volunteers`);
}
