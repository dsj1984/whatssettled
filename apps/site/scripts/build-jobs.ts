import { jobsFile, samplesFile } from '../src/jobs/build.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

/** The small jobs for volunteers' agents. apps/my reads this file every hour. */
export async function buildJobs(): Promise<void> {
  const file = jobsFile(siteIndex());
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
