import { problemPath } from '@whatssettled/core';
import { activeProblems } from '../../lib/lists.ts';
import { siteIndex } from '../../lib/site-data.ts';
import { problemsAsFiles } from '../../problem-pages/build.ts';

/** What this build came from. Checked after every deploy, and its age every six hours. */
export function GET(): Response {
  const index = siteIndex();
  const rendered = activeProblems(index)[problemsAsFiles(index).length];
  return Response.json({
    code_commit: process.env.CODE_COMMIT ?? null,
    data_commit: process.env.DATA_COMMIT ?? null,
    data_as_of: index.asOf,
    /** A page that the Worker renders, so the checks can ask for one. */
    rendered_page: rendered ? problemPath(rendered) : null,
  });
}
