import { createHash } from 'node:crypto';
import { z } from 'zod';

/** Written last and read first, so a list never names a file that is not there yet. */
export const MANIFEST = 'manifest.json';
export const BUCKET = 'whatssettled-downloads';

export const manifestSchema = z.strictObject({
  data_as_of: z.iso.datetime(),
  data_commit: z.string().nullable(),
  license: z.literal('CC-BY-4.0'),
  files: z.array(
    z.strictObject({
      // Only plain names, because they become paths in the bucket.
      name: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/),
      bytes: z.int().nonnegative(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ),
});
export type Manifest = z.infer<typeof manifestSchema>;

export function describeFile(name: string, content: Uint8Array): Manifest['files'][number] {
  return {
    name,
    bytes: content.byteLength,
    sha256: createHash('sha256').update(content).digest('hex'),
  };
}
