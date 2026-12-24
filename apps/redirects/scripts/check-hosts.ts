import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import ts from 'typescript';
import { CANONICAL_HOST } from '../src/index.ts';

// Asks every address the site answers to, over HTTP and HTTPS, whether it leads
// to the canonical one in a single step with the path and query kept. A bad
// certificate also fails, because the request then does.
//
// http://www.whatssettled.com may take a step to HTTPS first: Always Use HTTPS covers
// its whole domain and acts before the Worker. The HTTPS address is asked too.

const PATH = '/p/P7?view=expert';
const PAUSE_MS = 20_000;

/** Every address that must redirect. The canonical one answers HTTPS itself. */
export function redirectingAddresses(wranglerConfig: string): string[] {
  const { config, error } = ts.parseConfigFileTextToJson('wrangler.jsonc', wranglerConfig);
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  const { routes } = config as { routes: { pattern: string }[] };
  return [
    `http://${CANONICAL_HOST}`,
    ...routes.flatMap(({ pattern }) => [`http://${pattern}`, `https://${pattern}`]),
  ];
}

export async function redirectFailure(
  address: string,
  request: typeof fetch = fetch,
): Promise<string | null> {
  const target = `https://${CANONICAL_HOST}${PATH}`;
  const { protocol, host } = new URL(address);
  const isUpgradedFirst = protocol === 'http:' && host.endsWith(`.${CANONICAL_HOST}`);
  const targets = isUpgradedFirst ? [target, `https://${host}${PATH}`] : [target];
  try {
    const response = await request(`${address}${PATH}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
    const location = response.headers.get('location');
    if (response.status === 301 && location && targets.includes(location)) return null;
    return `${address}: ${response.status} to ${location ?? 'nowhere'}, not 301 to ${targets.join(' or ')}`;
  } catch (error) {
    const reason = error instanceof Error ? (error.cause ?? error.message) : error;
    return `${address}: ${String(reason)}`;
  }
}

async function main(attempts: number): Promise<void> {
  const config = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const addresses = redirectingAddresses(config);
  for (let attempt = 1; ; attempt += 1) {
    const results = await Promise.all(addresses.map((address) => redirectFailure(address)));
    const failures = results.filter((result) => result !== null);
    if (failures.length === 0) {
      console.log(`All ${addresses.length} addresses lead to https://${CANONICAL_HOST}`);
      return;
    }
    console.log(`Attempt ${attempt}:\n${failures.join('\n')}`);
    if (attempt >= attempts) process.exit(1);
    await wait(PAUSE_MS);
  }
}

// New certificates take some minutes, so a first deploy asks for more attempts.
if (import.meta.main) await main(Number(process.argv[2] ?? 3));
