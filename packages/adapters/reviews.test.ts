import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { z } from 'zod';

/** Sources that hold one file for each review, with its DOI. The others have files of another shape. */
const review = z.object({ doi: z.string(), results: z.record(z.string(), z.unknown()) });

const files = globSync('*/results/*.json', { cwd: import.meta.dirname });
const foldersOf = new Map<string, string[]>();
for (const file of files) {
  const parsed = review.safeParse(
    JSON.parse(readFileSync(path.join(import.meta.dirname, file), 'utf8')),
  );
  if (!parsed.success) continue;
  const doi = parsed.data.doi.toLowerCase();
  foldersOf.set(doi, [...(foldersOf.get(doi) ?? []), file]);
}

// Two copies would give the same question two pages. docs/runbooks/matches.md says how to join them.
it('copies each review into one source only', () => {
  expect(foldersOf.size).toBeGreaterThan(400);
  expect([...foldersOf.values()].filter((copies) => copies.length > 1)).toEqual([]);
});
