import { z } from 'zod';
import type { SourceReport } from './ingest.ts';

/** One open issue per cause. GitHub emails the owner, so this is the whole alarm. */
const LABEL = 'alert';

const issuesSchema = z.array(z.object({ number: z.int(), title: z.string() }));

export interface AlertOptions {
  /** `owner/name` of the repository that keeps the issues. */
  readonly repository: string;
  readonly token: string;
  readonly runUrl: string | null;
  readonly fetch?: typeof fetch;
}

function titleOf(sourceId: string): string {
  return `Source needs attention: ${sourceId}`;
}

/**
 * Problems can quote a source, so they are text from a stranger. A code block
 * longer than any run of backticks inside it keeps mentions and links inert.
 */
function bodyOf(report: SourceReport, runUrl: string | null): string {
  const details = [...report.problems, ...report.notes].join('\n').slice(0, 10_000);
  const longest = Math.max(2, ...[...details.matchAll(/`+/g)].map((match) => match[0].length));
  const fence = '`'.repeat(longest + 1);
  return [
    `The last run of \`${report.sourceId}\` was **${report.outcome}**. Its earlier data stays published.`,
    ...(report.degraded ? ['It was held more than once, so it is now marked degraded.'] : []),
    `${fence}text\n${details}\n${fence}`,
    'If the change is real, start the run again with this source under "accept". If the format changed, the parser needs a repair.',
    ...(runUrl ? [`Run: ${runUrl}`] : []),
  ].join('\n\n');
}

/** Opens an issue for each failed or held source, and closes it once the source recovers. */
export async function syncAlerts(
  reports: readonly SourceReport[],
  options: AlertOptions,
): Promise<void> {
  const doFetch = options.fetch ?? fetch;
  const call = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const response = await doFetch(`https://api.github.com/repos/${options.repository}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${options.token}`,
        'x-github-api-version': '2022-11-28',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${method} ${path}`);
    return response.json();
  };

  const open = issuesSchema.parse(
    await call('GET', `/issues?labels=${LABEL}&state=open&per_page=100`),
  );
  for (const report of reports) {
    if (report.outcome === 'not-due') continue;
    const title = titleOf(report.sourceId);
    const issue = open.find((each) => each.title === title);
    const broken = report.outcome === 'failed' || report.outcome === 'held';
    if (broken && !issue) {
      await call('POST', '/issues', {
        title,
        labels: [LABEL],
        body: bodyOf(report, options.runUrl),
      });
    } else if (!broken && issue) {
      await call('PATCH', `/issues/${issue.number}`, {
        state: 'closed',
        state_reason: 'completed',
      });
    }
  }
}
