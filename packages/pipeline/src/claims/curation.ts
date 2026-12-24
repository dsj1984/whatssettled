import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { claimSubject, nameActor } from '@whatssettled/adapter-kit';
import { type Row, slugify } from '@whatssettled/core';
import { parse } from 'yaml';
import { z } from 'zod';

const claimLink = z
  .strictObject({
    /** The claim, as `{source}:{entry}#{key}`. */
    claim: z.string().regex(/^[a-z0-9-]+:.+#.+$/),
    /** Another source's claim that this one repeats. */
    same_as: z
      .string()
      .regex(/^[a-z0-9-]+:.+#.+$/)
      .optional(),
    about: z.array(claimSubject).default([]),
  })
  .refine((link) => link.same_as !== undefined || link.about.length > 0, {
    error: 'A link says which claim this is, or what it is about',
  });
export type ClaimLink = z.output<typeof claimLink>;

const actor = z.strictObject({
  name: z.string().min(1),
  kind: z.enum(['person', 'organization', 'ai_system', 'tool', 'site']),
  url: z.url({ protocol: /^https$/ }).optional(),
  /** The name of whoever runs it. */
  operator: z.string().min(1).optional(),
});

export interface ClaimCuration {
  readonly links: readonly ClaimLink[];
  readonly actors: readonly Row<'actors'>[];
}

export function parseClaimCuration(links: unknown, actors: unknown): ClaimCuration {
  return {
    links: z.array(claimLink).parse(links ?? []),
    actors: z
      .array(actor)
      .parse(actors ?? [])
      .map(({ name, kind, url, operator }) => ({
        ...nameActor(name, kind, url ?? null),
        operator_id: operator === undefined ? null : slugify(operator),
      })),
  };
}

export async function readClaimCuration(repoRoot: string): Promise<ClaimCuration> {
  const read = async (name: string) =>
    parse(await readFile(path.join(repoRoot, 'curation', name), 'utf8'));
  return parseClaimCuration(await read('claims.yaml'), await read('actors.yaml'));
}
