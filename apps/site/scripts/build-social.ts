import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { siteIndex } from '../src/lib/site-data.ts';
import { problemsWithPicture } from '../src/problem-pages/build.ts';
import { DEFAULT_PREVIEW, problemPreviewPath } from '../src/social/paths.ts';
import { drawPreview, type Preview, problemPreview, SITE_PREVIEW } from '../src/social/preview.ts';
import { CLIENT } from './dist.ts';

/** The pictures that chat apps and social networks show beside a link. */
export async function buildSocial(): Promise<void> {
  const index = siteIndex();
  const jobs: [path: string, preview: Preview][] = [
    [DEFAULT_PREVIEW, SITE_PREVIEW],
    ...problemsWithPicture(index).map((problem): [string, Preview] => [
      problemPreviewPath(problem.id),
      problemPreview(index, problem),
    ]),
  ];
  await mkdir(join(CLIENT, 'social'), { recursive: true });
  const queue = jobs.values();
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (const [path, preview] of queue) {
        await writeFile(join(CLIENT, path), await drawPreview(preview));
      }
    }),
  );
  console.log(`Drew ${jobs.length} social previews`);
}
