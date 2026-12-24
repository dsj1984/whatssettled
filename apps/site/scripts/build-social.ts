import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { activeProblems } from '../src/lib/lists.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { DEFAULT_PREVIEW, problemPreviewPath } from '../src/social/paths.ts';
import { drawPreview, type Preview, problemPreview, SITE_PREVIEW } from '../src/social/preview.ts';

// Adds the social preview pictures to a built site. Runs after `astro build`,
// which empties dist/.

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const index = siteIndex();
const jobs: [path: string, preview: Preview][] = [
  [DEFAULT_PREVIEW, SITE_PREVIEW],
  ...activeProblems(index).map((problem): [string, Preview] => [
    problemPreviewPath(problem.id),
    problemPreview(index, problem),
  ]),
];

await mkdir(join(dist, 'social'), { recursive: true });
const queue = jobs.values();
await Promise.all(
  Array.from({ length: availableParallelism() }, async () => {
    for (const [path, preview] of queue) {
      await writeFile(join(dist, path), await drawPreview(preview));
    }
  }),
);
console.log(`Drew ${jobs.length} social previews`);
