import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { canonicalJson } from '@whatssettled/core';
import { z } from 'zod';

/**
 * What the next run must know about the last good one. It is working memory:
 * losing it costs one full read and one missed comparison, never a fact.
 */
const sourceState = z.strictObject({
  upstream_version: z.string().nullable(),
  parser_version: z.string().nullable(),
  shape: z
    .strictObject({
      samples: z.number(),
      paths: z.record(z.string(), z.record(z.string(), z.number())),
    })
    .nullable(),
  /** Records absent from the last sweep. Absent twice in a row means gone. */
  missing: z.array(z.string()),
  /** Held runs in a row. */
  holds: z.int(),
});
export type SourceState = z.infer<typeof sourceState>;

const EMPTY: SourceState = {
  upstream_version: null,
  parser_version: null,
  shape: null,
  missing: [],
  holds: 0,
};

function stateFile(root: string, sourceId: string): string {
  return path.join(root, 'state', `${sourceId}.json`);
}

export async function readState(root: string, sourceId: string): Promise<SourceState> {
  try {
    return sourceState.parse(JSON.parse(await readFile(stateFile(root, sourceId), 'utf8')));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return EMPTY;
    throw error;
  }
}

export async function writeState(
  root: string,
  sourceId: string,
  state: SourceState,
): Promise<void> {
  const file = stateFile(root, sourceId);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.new`, `${canonicalJson(state)}\n`);
  await rename(`${file}.new`, file);
}
