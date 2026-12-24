import { execFileSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Collects a finished build into deploy/: the bundled Worker and the files it
// serves. The deploy job uploads exactly this, and builds nothing itself.

const site = fileURLToPath(new URL('..', import.meta.url));
await rm(`${site}/deploy`, { recursive: true, force: true });
execFileSync('pnpm', ['exec', 'wrangler', 'deploy', '--dry-run', '--outdir', 'deploy/worker'], {
  cwd: site,
  stdio: 'inherit',
});
await cp(`${site}/dist`, `${site}/deploy/assets`, { recursive: true });
