import { siteIndex } from '../../lib/site-data.ts';

/** What this build came from. Checked after every deploy, and its age every six hours. */
export function GET(): Response {
  return Response.json({
    code_commit: process.env.CODE_COMMIT ?? null,
    data_commit: process.env.DATA_COMMIT ?? null,
    data_as_of: siteIndex().asOf,
  });
}
