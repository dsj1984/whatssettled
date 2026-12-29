import { jobsFile } from '../src/jobs/build.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

/** The small jobs for volunteers' agents. apps/my reads this file every hour. */
export async function buildJobs(): Promise<void> {
  const file = jobsFile(siteIndex());
  await writeFiles([['data/jobs.json', JSON.stringify(file)]]);
  console.log(`Picked ${file.jobs.length} jobs for volunteers`);
}
