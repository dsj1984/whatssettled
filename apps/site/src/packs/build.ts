import { gzipSync } from 'node:zlib';
import { packFile, packOf, packText } from './packs.ts';

/** Before compression. The Worker unpacks one of these for each request, in a few milliseconds. */
const PACK_CHARACTERS = 1_200_000;
const SAMPLE = 1000;

/** Enough packs for all records, judged by an even sample of them. */
export function packsFor(keys: readonly string[], recordOf: (key: string) => unknown): number {
  const step = Math.max(1, Math.floor(keys.length / SAMPLE));
  const sample = keys.filter((_, i) => i % step === 0);
  const size = sample.reduce((sum, key) => sum + JSON.stringify(recordOf(key)).length, 0);
  const total = (size / Math.max(1, sample.length)) * keys.length;
  return 2 ** Math.ceil(Math.log2(Math.max(1, total / PACK_CHARACTERS)));
}

/**
 * Every pack of a folder, one at a time, because all of them together can be
 * larger than memory. A pack that is empty is still made, so a missing file is
 * always a fault and never an unknown key.
 */
export function* buildPacks(
  folder: string,
  packs: number,
  keys: readonly string[],
  recordOf: (key: string) => unknown,
): Generator<[file: string, content: Uint8Array]> {
  const keysOf = Array.from({ length: packs }, (): string[] => []);
  for (const key of keys) keysOf[packOf(key, packs)]?.push(key);
  for (const [i, own] of keysOf.entries()) {
    const text = packText(own.sort().map((key) => [key, recordOf(key)] as const));
    yield [packFile(folder, i), gzipSync(text)];
  }
}
