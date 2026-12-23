import { z } from 'zod';
import { formatId, type NumberedEntity, parseId } from './ids.ts';

export const ledgerEntry = z.strictObject({
  id: z.string(),
  /** What the ID was first given to, such as a statement hash. It decides who keeps it in a split. */
  issued_for: z.string().min(1),
  issued_at: z.iso.datetime(),
});
export type LedgerEntry = z.infer<typeof ledgerEntry>;

/** Hands out IDs in order. An ID, once issued, is never given to anything else. */
export class IdLedger {
  readonly entity: NumberedEntity;
  readonly #entries: LedgerEntry[] = [];
  readonly #bySubject = new Map<string, string>();

  constructor(entity: NumberedEntity, entries: Iterable<LedgerEntry> = []) {
    this.entity = entity;
    for (const entry of entries) this.#add(entry);
  }

  #add(entry: LedgerEntry): void {
    const expected = this.#entries.length + 1;
    if (parseId(this.entity, entry.id) !== expected) {
      throw new Error(
        `The ${this.entity} ledger should continue with ${formatId(this.entity, expected)}, found ${entry.id}`,
      );
    }
    if (this.#bySubject.has(entry.issued_for)) {
      throw new Error(`The ${this.entity} ledger lists ${entry.issued_for} twice`);
    }
    this.#entries.push(entry);
    this.#bySubject.set(entry.issued_for, entry.id);
  }

  get entries(): readonly LedgerEntry[] {
    return this.#entries;
  }

  find(subject: string): string | null {
    return this.#bySubject.get(subject) ?? null;
  }

  /** The ID for a subject: the one it already has, or the next number. */
  issue(subject: string, at: string): string {
    const existing = this.find(subject);
    if (existing !== null) return existing;
    const id = formatId(this.entity, this.#entries.length + 1);
    this.#add(ledgerEntry.parse({ id, issued_for: subject, issued_at: at }));
    return id;
  }
}
