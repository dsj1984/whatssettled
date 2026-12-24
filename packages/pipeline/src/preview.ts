import { access } from 'node:fs/promises';
import type { Adapter } from '@whatssettled/adapter-kit';
import {
  NUMBERED_ENTITIES,
  type NumberedEntity,
  TABLE_NAMES,
  type TableName,
} from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import type { ClaimCuration } from './claims/curation.ts';
import { linkClaims } from './claims/index.ts';
import { derive } from './derive.ts';
import type { Curation } from './resolve/curation.ts';
import { type ResolveReport, resolve } from './resolve/index.ts';

export interface PreviewOptions {
  readonly from: RecordStore;
  /** Where the sources in shadow keep their records. */
  readonly shadow: RecordStore;
  readonly to: RecordStore;
  readonly adapters: readonly Adapter[];
  readonly curation: Curation;
  readonly claims: ClaimCuration;
}

/**
 * Writes a copy of the data as it would be with every source live and every field open.
 * Nothing that is published reads the copy, and what it was made from stays as it is.
 */
export async function preview(options: PreviewOptions): Promise<ResolveReport> {
  const { from, shadow, to, curation, claims } = options;
  const isThere = await access(to.root).then(
    () => true,
    () => false,
  );
  if (isThere) throw new Error(`${to.root} is there already. Name a new folder.`);

  // A source that went live leaves its old records in shadow, and those are out of date.
  const inShadow = new Set(
    options.adapters.flatMap(({ manifest }) => (manifest.state === 'shadow' ? manifest.id : [])),
  );
  const isWanted = (row: object) => {
    if ('source_id' in row) return inShadow.has(String(row.source_id));
    if ('source_record_id' in row) {
      return inShadow.has(String(row.source_record_id).split(':', 1)[0] ?? '');
    }
    return 'id' in row && inShadow.has(String(row.id));
  };
  const copy = async <T extends TableName>(table: T) =>
    to.write(table, [...(await from.read(table)), ...(await shadow.read(table)).filter(isWanted)]);
  for (const table of TABLE_NAMES) await copy(table);
  for (const entity of Object.keys(NUMBERED_ENTITIES) as NumberedEntity[]) {
    await to.writeLedger(await from.readLedger(entity));
  }

  const sources = await to.read('sources');
  await to.write(
    'sources',
    sources.map((row) => (row.state === 'shadow' ? { ...row, state: 'live' as const } : row)),
  );
  const adapters = options.adapters.map((adapter) =>
    adapter.manifest.state === 'shadow'
      ? { ...adapter, manifest: { ...adapter.manifest, state: 'live' as const } }
      : adapter,
  );
  const report = await resolve({ store: to, adapters, curation, isOpen: () => true });
  await linkClaims({ store: to, adapters, curation: claims });
  await derive(to);
  return report;
}
