import { createHash, type Hash } from 'node:crypto';
import { type FileHandle, open, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { Writable } from 'node:stream';
import type { Manifest } from './downloads.ts';

/** Cloudflare takes at most 300 MB in one upload to a bucket. */
const MAX_PART_BYTES = 250_000_000;

/**
 * Writes one file, or parts named `.part1`, `.part2` and so on when it is too
 * large to upload in one piece. The parts put one after the other are the file.
 */
export function writeParts(folder: string, name: string, maxBytes = MAX_PART_BYTES) {
  const files: Manifest['files'] = [];
  let part: { handle: FileHandle; name: string; bytes: number; hash: Hash } | null = null;

  const start = async () => {
    const own = `${name}.part${files.length + 1}`;
    return {
      handle: await open(join(folder, own), 'w'),
      name: own,
      bytes: 0,
      hash: createHash('sha256'),
    };
  };
  const finish = async () => {
    if (!part) return;
    await part.handle.close();
    files.push({ name: part.name, bytes: part.bytes, sha256: part.hash.digest('hex') });
    part = null;
  };
  const write = async (chunk: Buffer) => {
    for (let at = 0; at < chunk.length; ) {
      part ??= await start();
      const piece = chunk.subarray(at, at + maxBytes - part.bytes);
      await part.handle.writeFile(piece);
      part.hash.update(piece);
      part.bytes += piece.length;
      at += piece.length;
      if (part.bytes === maxBytes) await finish();
    }
  };
  const end = async () => {
    await finish();
    const [only] = files;
    if (files.length !== 1 || !only) return;
    await rename(join(folder, only.name), join(folder, name));
    only.name = name;
  };

  const stream = new Writable({
    write: (chunk: Buffer, _, done) => void write(chunk).then(() => done(), done),
    final: (done) => void end().then(() => done(), done),
  });
  /** `files` is complete when the stream has finished. */
  return { stream, files };
}
