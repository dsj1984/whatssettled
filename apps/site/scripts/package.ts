import { execFileSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CLIENT } from './dist.ts';

// Collects a finished build into deploy/: the bundled Worker and the files it
// serves. The deploy job uploads exactly this, and builds nothing itself. The bulk downloads
// are put beside them by build-downloads.ts.

const site = fileURLToPath(new URL('..', import.meta.url));
for (const part of ['worker', 'assets']) {
  await rm(`${site}/deploy/${part}`, { recursive: true, force: true });
}
execFileSync('pnpm', ['exec', 'wrangler', 'deploy', '--dry-run', '--outdir', 'deploy/worker'], {
  cwd: site,
  stdio: 'inherit',
});
await cp(CLIENT, `${site}/deploy/assets`, { recursive: true });
