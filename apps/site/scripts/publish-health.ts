import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { type HealthDay, HISTORY_KEY, withDay } from '../src/admin/files.ts';
import { BUCKET } from './downloads.ts';
import { type Account, call, succeed } from './publish-downloads.ts';

// Adds how the pages stand today to the history that /admin shows. Runs after a deploy, so it
// only counts what readers got.

export async function publishHealth(today: HealthDay, account: Account): Promise<number> {
  const path = `/${BUCKET}/objects/${HISTORY_KEY}`;
  const stored = await call(account, path);
  // Anything else than "there is none yet" must not start the history again.
  if (!stored.ok && stored.status !== 404) {
    throw new Error(`Cloudflare answered ${stored.status} about the history`);
  }
  const history = stored.ok ? ((await stored.json()) as HealthDay[]) : [];
  const days = withDay(history, today);
  const response = await call(account, path, { method: 'PUT', body: JSON.stringify(days) });
  await succeed(response, 'The history was not saved');
  return days.length;
}

if (import.meta.main) {
  const [file] = process.argv.slice(2);
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!file || !id || !token) {
    console.error(
      'Usage: CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node scripts/publish-health.ts <today.json>',
    );
    process.exit(1);
  }
  const today = JSON.parse(await readFile(resolve(file), 'utf8')) as HealthDay;
  console.log(`The history of page health has ${await publishHealth(today, { id, token })} days`);
}
