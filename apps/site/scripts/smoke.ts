import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

// Asks a deployed site the few questions that show it works. With a code commit,
// also waits until the site serves the build of that commit. With --fresh, also
// checks that the data runs have not stopped, which nothing else would notice.

export interface Check {
  path: string;
  status: number;
  /** What the content type starts with. Empty for an answer without content. */
  type: string;
  contains?: string;
  /** Whether search engines must be told to stay away, or must not. Unchecked if left out. */
  hidden?: boolean;
}

const CHECKS: Check[] = [
  { path: '/', status: 200, type: 'text/html', contains: '<title>What’s Settled</title>' },
  // The first problem that got an ID. IDs are permanent, so this always redirects.
  { path: '/p/P1', status: 301, type: '' },
  { path: '/p/P999999999', status: 404, type: 'text/html', contains: '</html>' },
  { path: '/api/v1/problems?limit=1', status: 200, type: 'application/json', contains: '"P' },
  { path: '/api/v1/openapi.json', status: 200, type: 'application/json', contains: '/status' },
  { path: '/api/v1/fields', status: 200, type: 'application/json', contains: '"mathematics"' },
  { path: '/llms.txt', status: 200, type: 'text/plain', contains: '/api/v1/fields' },
  { path: '/api/v1/not-an-endpoint', status: 404, type: 'application/problem+json' },
];

export async function failure(
  base: string,
  { path, status, type, contains, hidden }: Check,
  request: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const response = await request(new URL(path, base), {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.text();
    if (response.status !== status) return `${path}: status ${response.status}, not ${status}`;
    const actual = response.headers.get('content-type') ?? 'nothing';
    if (!actual.startsWith(type)) return `${path}: content type ${actual}, not ${type}`;
    if (contains && !body.includes(contains)) return `${path}: does not contain ${contains}`;
    const isHidden = response.headers.get('x-robots-tag')?.includes('noindex') ?? false;
    if (hidden === true && !isHidden) return `${path}: search engines are allowed`;
    if (hidden === false && isHidden) return `${path}: search engines are told to stay away`;
    return null;
  } catch (error) {
    return `${path}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/** The sources are read every six hours, so this allows several missed runs. */
const STALE_AFTER_HOURS = 36;

export function staleness(dataAsOf: string, now: Date): string | null {
  const hours = (now.getTime() - Date.parse(dataAsOf)) / 3_600_000;
  // Written this way round so that a date that cannot be read also fails.
  if (hours <= STALE_AFTER_HOURS) return null;
  return `the data is from ${dataAsOf}, more than ${STALE_AFTER_HOURS} hours ago`;
}

interface Build {
  data_as_of?: string;
  /** Missing in builds from before the Worker rendered pages. */
  rendered_page?: string | null;
}

/** Checks that need to know what the build holds. */
async function buildFailures(base: string, fresh: boolean): Promise<(string | null)[]> {
  try {
    const response = await fetch(new URL('/data/build.json', base), {
      signal: AbortSignal.timeout(10_000),
    });
    const { data_as_of, rendered_page: path } = (await response.json()) as Build;
    return [
      ...(fresh ? [staleness(data_as_of ?? 'an unknown date', new Date())] : []),
      ...(path
        ? [await failure(base, { path, status: 200, type: 'text/html', contains: '</html>' })]
        : []),
    ];
  } catch (error) {
    return [`/data/build.json: ${error instanceof Error ? error.message : String(error)}`];
  }
}

async function main(base: string, commit: string | undefined, fresh: boolean): Promise<void> {
  // Copies on workers.dev would compete with the real site in search results.
  const hidden = new URL(base).hostname.endsWith('.workers.dev');
  const checks = CHECKS.map((check) => (check.path === '/' ? { ...check, hidden } : check));
  if (commit) {
    checks.push({
      path: '/data/build.json',
      status: 200,
      type: 'application/json',
      contains: commit,
    });
  }
  let failures: string[] = [];
  // A new address or version can take a little while to reach every location.
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const results = await Promise.all([
      ...checks.map((check) => failure(base, check)),
      buildFailures(base, fresh),
    ]).then((answers) => answers.flat());
    failures = results.filter((result) => result !== null);
    if (failures.length === 0) {
      console.log(`${base} works: ${results.length} checks passed`);
      return;
    }
    console.log(`Attempt ${attempt}: ${failures.join('; ')}`);
    if (attempt < 10) await wait(6000);
  }
  console.error(`${base} does not work:\n${failures.join('\n')}`);
  process.exit(1);
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    options: { fresh: { type: 'boolean', default: false } },
    allowPositionals: true,
  });
  const [base, commit] = positionals;
  if (base === undefined) {
    console.error('Usage: node scripts/smoke.ts <site address> [code commit] [--fresh]');
    process.exit(1);
  }
  await main(base, commit, values.fresh);
}
