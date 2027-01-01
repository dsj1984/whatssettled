import { type Bucket, restore } from '../src/backup.ts';
import { memoryDesk } from '../src/desk/testing.ts';

// Puts the newest backup of the volunteers' work into an empty desk in memory, to see that it
// can be done. Prints counts and nothing about anybody, because the log is public.

const BUCKET = 'whatssettled-my-backups';
const DAY = 86_400_000;

const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!id || !token) {
  console.error(
    'Usage: CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node scripts/check-backup.ts',
  );
  process.exit(1);
}

const bucket: Pick<Bucket, 'get'> = {
  async get(key) {
    const address = `https://api.cloudflare.com/client/v4/accounts/${id}/r2/buckets/${BUCKET}/objects/${key}`;
    const response = await fetch(address, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Cloudflare answered ${response.status} about ${key}`);
    return response;
  },
};

const dates = [0, 1].map((back) => new Date(Date.now() - back * DAY).toISOString().slice(0, 10));
const found = await Promise.all(dates.map((date) => bucket.get(`${date}/done.json`)));
const date = dates.find((_, at) => found[at]);
if (!date) throw new Error(`There is no backup of ${dates.join(' or ')}`);

const desk = memoryDesk();
const remote = {
  putBack: async (...args: Parameters<typeof desk.putBack>) => desk.putBack(...args),
};
const done = await restore(remote, bucket, date);
const people = desk.volunteers();
if (people.length !== done.users.rows) throw new Error('Not everybody came back');
console.log(`The backup of ${date} can be put back:`);
for (const [table, { rows }] of Object.entries(done)) console.log(`  ${table}: ${rows}`);
