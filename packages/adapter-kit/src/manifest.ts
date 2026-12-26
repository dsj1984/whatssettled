import { CADENCES, TIERS } from '@whatssettled/core';
import { z } from 'zod';

/**
 * What the pipeline needs to know about a source, as data. Everything an owner
 * must review before a source goes live is in here: access, license, what is
 * kept, and how its status words are read.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');
const httpsUrl = z.url({ protocol: /^https$/ });

const gitInput = z.strictObject({
  kind: z.literal('git'),
  git: z.strictObject({
    url: httpsUrl,
    /** Files to read, in gitignore syntax. Nothing else is downloaded. */
    include: z.array(z.string().startsWith('/')).min(1),
    /**
     * Files handed to `parse` as context with every item, by repository path. A `*`
     * stands for any name within one folder, such as `docs/*.md`.
     */
    context: z.array(z.string()).default([]),
    /** For a source that is read once: the commit to read, instead of the newest one. */
    commit: z
      .string()
      .regex(/^[0-9a-f]{40}$/)
      .optional(),
  }),
});

const paging = z.discriminatedUnion('style', [
  z.strictObject({ style: z.literal('none') }),
  z.strictObject({
    style: z.literal('offset'),
    itemsKey: z.string(),
    totalKey: z.string(),
    limitParam: z.string().default('limit'),
    offsetParam: z.string().default('offset'),
    pageSize: z.int().positive(),
  }),
  z.strictObject({
    style: z.literal('cursor'),
    /** Key in the response that holds the next cursor. Null or absent ends the walk. */
    nextKey: z.string(),
    cursorParam: z.string().default('cursor'),
  }),
  z.strictObject({
    style: z.literal('page'),
    pageParam: z.string().default('page'),
    /** The keys that lead to the address of the next page. Null or absent ends the walk. */
    nextAt: z.array(z.string()).min(1),
  }),
]);

const jsonApiInput = z.strictObject({
  kind: z.literal('json-api'),
  api: z.strictObject({
    baseUrl: httpsUrl,
    path: z.string().startsWith('/'),
    query: z.record(z.string(), z.string()).default({}),
    paging,
  }),
});

const fileInput = z.strictObject({
  kind: z.literal('file'),
  file: z.union([
    z.strictObject({ url: httpsUrl }),
    /** Pages that make one source together. Each needs a file name of its own. */
    z.strictObject({ urls: z.array(httpsUrl).min(2) }),
    /** Folder in this repository, and the extensions to read. */
    z.strictObject({ dir: z.string(), extensions: z.array(z.string().startsWith('.')).min(1) }),
  ]),
});

/** New records since a date. Read by `pnpm discover`, and not by an adapter. */
const feedInput = z.strictObject({
  kind: z.literal('feed'),
  feed: z.discriminatedUnion('protocol', [
    z.strictObject({
      protocol: z.literal('oai-pmh'),
      url: httpsUrl,
      metadataPrefix: z.string(),
      set: z.string(),
    }),
    z.strictObject({
      protocol: z.literal('rss'),
      url: httpsUrl,
      /** Whether we may open a post that the feed only announces. */
      openPosts: z.boolean(),
      /** Other hosts of the same owner to which its posts may lead. */
      alsoHosts: z.array(z.string()).default([]),
    }),
    z.strictObject({
      protocol: z.literal('sitemap'),
      url: httpsUrl,
      /** The start of the addresses that are posts. */
      include: httpsUrl,
    }),
  ]),
});

const common = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  homeUrl: httpsUrl,
  /** What the source is to us, which decides how its word is weighed. */
  role: z.enum(['registry', 'claimant', 'checker', 'prize_body', 'index', 'curated', 'reference']),
  mode: z.enum(['sweep', 'lookup']).default('sweep'),
  state: z.enum(['shadow', 'live', 'degraded', 'retired', 'hidden']),
  cadence: z.enum(CADENCES),
  minIntervalMs: z.int().min(0),
  /** For a server that takes longer than usual to write its answer. */
  timeoutMs: z.int().positive().max(600_000).optional(),
  staleAfterHours: z.int().positive(),
  /** The source this one copies from, or null. */
  upstream: z.string().nullable(),
  tiers: z.array(z.enum(TIERS)).min(1),
  /**
   * `papers`: every record is a paper that others tested, and gets a page. The
   * record's ID is the DOI, or another lasting ID for a paper that has none, and it
   * makes one claim. Papers with the same ID share a page and that claim.
   */
  pages: z.enum(['papers']).nullable().default(null),
  license: z.strictObject({
    spdx: z.string().nullable(),
    note: z.string().nullable(),
    checkedAt: isoDate,
  }),
  access: z.strictObject({
    termsUrl: httpsUrl.nullable(),
    robotsAllowed: z.literal(true, 'a source that forbids automated reading gets no adapter'),
    checkedAt: isoDate,
  }),
  attribution: z.string().min(1),
  /** Fields that may be saved. Anything else is dropped before it is written. */
  stores: z.array(z.string()).min(1),
});

export const sourceManifestSchema = z.discriminatedUnion('kind', [
  common.extend(gitInput.shape),
  common.extend(jsonApiInput.shape),
  common.extend(fileInput.shape),
  common.extend(feedInput.shape),
]);

export type SourceManifest = z.output<typeof sourceManifestSchema>;
export type SourceManifestInput = z.input<typeof sourceManifestSchema>;

/** Checks a manifest and fills in its defaults. Unknown keys are errors. */
export function defineManifest<K extends SourceManifest['kind']>(
  input: Extract<SourceManifestInput, { kind: K }>,
): Extract<SourceManifest, { kind: K }> {
  return sourceManifestSchema.parse(input) as Extract<SourceManifest, { kind: K }>;
}
