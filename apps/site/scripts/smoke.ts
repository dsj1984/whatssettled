import { setTimeout as wait } from 'node:timers/promises';

// Asks a deployed site the few questions that show it works. With a second
// argument, also waits until the site serves the build of that code commit.

export interface Check {
  path: string;
  status: number;
  type: string;
  contains?: string;
  /** Whether search engines must be told to stay away. Unchecked if left out. */
  hidden?: boolean;
}

const CHECKS: Check[] = [
  { path: '/', status: 200, type: 'text/html', contains: '<title>What’s Settled</title>' },
  { path: '/data/problem-paths.json', status: 200, type: 'application/json' },
  { path: '/p/P999999999', status: 404, type: 'text/html', contains: '</html>' },
  { path: '/api/v1/problems?limit=1', status: 200, type: 'application/json', contains: '"P' },
  { path: '/api/v1/openapi.json', status: 200, type: 'application/json', contains: '/status' },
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
    if (hidden && !isHidden) return `${path}: search engines are allowed`;
    return null;
  } catch (error) {
    return `${path}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

async function main(base: string, commit: string | undefined): Promise<void> {
  // Copies on workers.dev would compete with the real site in search results.
  const hidden = new URL(base).hostname.endsWith('.workers.dev');
  const checks = CHECKS.map((check) => ({ ...check, hidden: hidden && check.path === '/' }));
  if (commit) {
    checks.push({
      path: '/data/build.json',
      status: 200,
      type: 'application/json',
      contains: commit,
      hidden: false,
    });
  }
  let failures: string[] = [];
  // A new address or version can take a little while to reach every location.
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const results = await Promise.all(checks.map((check) => failure(base, check)));
    failures = results.filter((result) => result !== null);
    if (failures.length === 0) {
      console.log(`${base} works: ${checks.length} checks passed`);
      return;
    }
    console.log(`Attempt ${attempt}: ${failures.join('; ')}`);
    if (attempt < 10) await wait(6000);
  }
  console.error(`${base} does not work:\n${failures.join('\n')}`);
  process.exit(1);
}

if (import.meta.main) {
  const [base, commit] = process.argv.slice(2);
  if (base === undefined) {
    console.error('Usage: node scripts/smoke.ts <site address> [code commit]');
    process.exit(1);
  }
  await main(base, commit);
}
