import { canonicalJson, sha256Hex } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { sourceManifestSchema } from './manifest.ts';
import { emitFacts, readItem, UnknownStatusWordError } from './record.ts';
import type { Adapter, RawItem } from './types.ts';

const CHECKED_WITHIN_DAYS = 366;

export interface ContractOptions {
  /** Real responses. At least 20 records between them. */
  readonly fixtures: readonly RawItem[];
  /** One of the fixtures, changed to carry a status word that does not exist. Null when
   * the source has no status words. */
  readonly unknownStatus: RawItem | null;
  /** Set when the fixtures are the whole source and it has fewer than 20 records. */
  readonly complete?: boolean;
  readonly now?: Date;
}

/** Tests every adapter must pass. See SPEC 5.7. */
export function describeAdapterContract(adapter: Adapter, options: ContractOptions): void {
  const { manifest, guards } = adapter;
  const read = () => options.fixtures.flatMap((item) => readItem(adapter, item));

  describe(`${manifest.id}: adapter contract`, () => {
    it('has a valid manifest', () => {
      expect(() => sourceManifestSchema.parse(manifest)).not.toThrow();
    });

    it('had its license and access checked within a year', () => {
      const now = (options.now ?? new Date()).getTime();
      for (const { checkedAt } of [manifest.license, manifest.access]) {
        expect((now - Date.parse(checkedAt)) / 86_400_000).toBeLessThan(CHECKED_WITHIN_DAYS);
      }
    });

    it('sets guards that can trip', () => {
      expect(guards.minRecords).toBeGreaterThan(0);
      for (const percent of [guards.maxChangePct, guards.maxGonePct]) {
        expect(percent).toBeGreaterThan(0);
        expect(percent).toBeLessThanOrEqual(20);
      }
    });

    const minimum = options.complete ? guards.minRecords : 20;
    it(`reads at least ${minimum} records from the fixtures, each with its own ID`, () => {
      const ids = read().map((record) => record.native_id);
      expect(ids.length).toBeGreaterThanOrEqual(minimum);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('gives the same records and facts every time', () => {
      const digest = () => {
        const records = read();
        return sha256Hex(
          canonicalJson(records.map((record) => [record, emitFacts(adapter, record)])),
        );
      };
      expect(digest()).toBe(digest());
    });

    it('keeps nothing outside `stores`', () => {
      for (const record of read()) {
        expect(manifest.stores).toEqual(expect.arrayContaining(Object.keys(record.fields)));
      }
    });

    it('emits valid facts, with links readers can open', () => {
      for (const record of read()) {
        expect(() => emitFacts(adapter, record)).not.toThrow();
        expect(record.url).toMatch(/^https:\/\//);
      }
    });

    const { unknownStatus } = options;
    it.skipIf(unknownStatus === null)('stops at a status word it does not know', () => {
      expect(() => {
        for (const record of readItem(adapter, unknownStatus as RawItem))
          emitFacts(adapter, record);
      }).toThrow(UnknownStatusWordError);
    });
  });
}
