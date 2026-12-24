import { type Facts, factsSchema } from './facts.ts';
import type { AdapterDefinition, ParsedRecord, RawItem, StoredRecord } from './types.ts';

/** A status word the manifest or parser does not know. It holds the run; it is never guessed. */
export class UnknownStatusWordError extends Error {
  override readonly name = 'UnknownStatusWordError';
  readonly word: string;

  constructor(word: string) {
    super(`Unknown status word: ${JSON.stringify(word)}`);
    this.word = word;
  }
}

/** Looks a word up in a map of known words. */
export function readStatus<T>(words: Readonly<Record<string, T>>, word: string): T {
  if (!Object.hasOwn(words, word)) throw new UnknownStatusWordError(word);
  return words[word] as T;
}

/**
 * Keeps only what the manifest lists under `stores`. The license decision is
 * enforced here, once, instead of being trusted to every parser.
 */
export function keepStored(stores: readonly string[], parsed: ParsedRecord): StoredRecord {
  return {
    native_id: parsed.native_id,
    url: parsed.url,
    title: stores.includes('title') ? parsed.title : null,
    fields: Object.fromEntries(
      Object.entries(parsed.fields).filter(([key]) => stores.includes(key)),
    ),
    locator: parsed.locator ?? {},
    derived_from: parsed.derived_from ?? null,
    derived_version: parsed.derived_version ?? null,
  };
}

export function emitFacts(adapter: AdapterDefinition, record: StoredRecord): Facts {
  return factsSchema.parse(adapter.emit(record));
}

export function readItem(adapter: AdapterDefinition, item: RawItem): StoredRecord[] {
  return adapter.parse(item).map((parsed) => keepStored(adapter.manifest.stores, parsed));
}
