import { z } from 'zod';

const issuesSchema = z.array(z.object({ number: z.int(), title: z.string() }));
export type Issue = z.infer<typeof issuesSchema>[number];

export interface IssuesOptions {
  /** `owner/name` of the repository that keeps the issues. */
  readonly repository: string;
  readonly token: string;
  readonly fetch?: typeof fetch;
}

/** Issues are how the scheduled jobs reach a person: GitHub emails the owner about each. */
export class GitHubIssues {
  readonly #options: IssuesOptions;

  constructor(options: IssuesOptions) {
    this.#options = options;
  }

  async #call(method: string, path: string, body?: unknown): Promise<unknown> {
    const { repository, token } = this.#options;
    const response = await (this.#options.fetch ?? fetch)(
      `https://api.github.com/repos/${repository}${path}`,
      {
        method,
        signal: AbortSignal.timeout(30_000),
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${token}`,
          'x-github-api-version': '2022-11-28',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
    );
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${method} ${path}`);
    return response.json();
  }

  async open(label: string): Promise<Issue[]> {
    return issuesSchema.parse(
      await this.#call('GET', `/issues?labels=${label}&state=open&per_page=100`),
    );
  }

  /** Also finds one that was closed. */
  async exists(title: string, label: string): Promise<boolean> {
    const issues = issuesSchema.parse(
      await this.#call('GET', `/issues?labels=${label}&state=all&per_page=100`),
    );
    return issues.some((issue) => issue.title === title);
  }

  async create(title: string, label: string, body: string): Promise<void> {
    await this.#call('POST', '/issues', { title, labels: [label], body });
  }

  async close(number: number): Promise<void> {
    await this.#call('PATCH', `/issues/${number}`, { state: 'closed', state_reason: 'completed' });
  }
}
