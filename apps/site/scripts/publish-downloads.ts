import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { BUCKET, describeFile, MANIFEST, type Manifest, manifestSchema } from './downloads.ts';

// Uploads the bulk files to their public bucket, and makes the bucket the first
// time. Runs in the deploy job, before the Worker that is bound to the bucket. Also keeps
// the stylesheets, scripts and fonts of every version there: see src/worker/old-assets.ts.

const API = 'https://api.cloudflare.com/client/v4';

export interface Account {
  id: string;
  token: string;
  request?: typeof fetch;
  /** Between tries, in milliseconds. */
  pause?: number;
}

export async function call(
  account: Account,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const { id, token, request = fetch, pause = 2000 } = account;
  for (let attempt = 1; ; attempt += 1) {
    let failure: unknown;
    try {
      const response = await request(`${API}/accounts/${id}/r2/buckets${path}`, {
        ...init,
        headers: { ...init.headers, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(300_000),
      });
      if (response.status !== 429 && response.status < 500) return response;
      failure = new Error(`Cloudflare answered ${response.status}`);
    } catch (error) {
      failure = error;
    }
    if (attempt === 3) throw failure;
    await wait(pause * attempt);
  }
}

export async function succeed(response: Response, what: string): Promise<void> {
  if (!response.ok) throw new Error(`${what}: ${response.status} ${await response.text()}`);
}

async function ensureBucket(account: Account): Promise<void> {
  if ((await call(account, `/${BUCKET}`)).ok) return;
  const created = await call(account, '', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: BUCKET }),
  });
  await succeed(created, `The bucket ${BUCKET} could not be made`);
}

/** Uploads one set. The manifest goes last, because it says that the rest is there. */
async function upload(account: Account, folder: string, set: string, manifest: Manifest) {
  const put = async (name: string, body: Uint8Array<ArrayBuffer>) => {
    const response = await call(account, `/${BUCKET}/objects/${set}/${name}`, {
      method: 'PUT',
      body,
    });
    await succeed(response, `${set}/${name} was not uploaded`);
  };
  for (const file of manifest.files) {
    const content = await readFile(join(folder, file.name));
    if (describeFile(file.name, content).sha256 !== file.sha256) {
      throw new Error(`${file.name} is not the file that the manifest describes`);
    }
    await put(file.name, content);
  }
  await put(MANIFEST, await readFile(join(folder, MANIFEST)));
}

/** Replaces the latest set, and keeps the first one of each month for good. */
export async function publishDownloads(folder: string, account: Account): Promise<string[]> {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(join(folder, MANIFEST), 'utf8')));
  await ensureBucket(account);
  await upload(account, folder, 'latest', manifest);
  const month = manifest.data_as_of.slice(0, 7);
  const kept = await call(account, `/${BUCKET}/objects/${month}/${MANIFEST}`);
  await kept.body?.cancel();
  if (kept.ok) return ['latest'];
  if (kept.status !== 404) throw new Error(`Cloudflare answered ${kept.status} about ${month}`);
  await upload(account, folder, month, manifest);
  return ['latest', month];
}

/** Their names hold a hash of the content, so a file is never replaced by another. */
export async function publishAssets(folder: string, account: Account): Promise<number> {
  const names = await readdir(folder);
  await Promise.all(
    names.map(async (name) => {
      const body = await readFile(join(folder, name));
      const path = `/${BUCKET}/objects/assets/${encodeURIComponent(name)}`;
      await succeed(await call(account, path, { method: 'PUT', body }), `${name} was not uploaded`);
    }),
  );
  return names.length;
}

if (import.meta.main) {
  const [folder, assets] = process.argv.slice(2);
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!folder || !assets || !id || !token) {
    console.error(
      'Usage: CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node scripts/publish-downloads.ts <downloads> <assets>',
    );
    process.exit(1);
  }
  const sets = await publishDownloads(resolve(folder), { id, token });
  const count = await publishAssets(resolve(assets), { id, token });
  console.log(`Published ${sets.join(' and ')}, and ${count} assets`);
}
