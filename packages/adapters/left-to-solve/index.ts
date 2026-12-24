import {
  defineAdapter,
  type ExternalRef,
  readStatus,
  type StoredRecord,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const pageSchema = z.object({
  upstream: z.object({ commit: z.string().regex(/^[0-9a-f]{40}$/) }),
  items: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      source: z.string(),
      kind: z.string(),
      fields: z.array(z.string()),
      prize: z.string().nullable(),
      solved: z.boolean(),
      claimed: z.boolean(),
    }),
  ),
});

const fieldsSchema = z.object({
  claimed: z.boolean(),
  kind: z.string(),
  solved: z.boolean(),
});
type Fields = z.infer<typeof fieldsSchema>;

/**
 * Entries copied from Formal Conjectures keep the Lean name as their ID, such as
 * `Erdos3.erdos_3`. The site's own entries use slugs, such as `wp-abc-conjecture`.
 */
export function isLeanName(id: string): boolean {
  return /^[\p{L}_][\p{L}\p{N}_']*\.[^\s-]+$/u.test(id);
}

const KINDS = {
  open: 'open',
  /** Open, and listed without a Lean statement. */
  unformalized: 'open',
  known: 'solved_unspecified',
  /** Practice problems for agents. Their status says nothing about research. */
  warmup: null,
} as const;

/** SPEC 3.3. A solution recorded on the site outranks a claim, and both outrank `kind`. */
function positionOf(fields: Fields) {
  const value = readStatus(KINDS, fields.kind);
  if (value !== 'open') return value;
  if (fields.solved) return 'solved_unspecified';
  return fields.claimed ? 'claimed' : 'open';
}

function originalWord(fields: Fields): string {
  const flags = [fields.solved && 'solved', fields.claimed && 'claimed'].filter(Boolean);
  return [fields.kind, ...flags].join(', ');
}

function refsOf(record: StoredRecord): ExternalRef[] {
  const id = record.native_id;
  if (record.derived_from) return [{ scheme: 'lean-decl', value: id, relation: 'same' }];
  const oeis = /^oeis-a(\d{6})(?:$|-)/.exec(id)?.[1];
  return oeis ? [{ scheme: 'oeis', value: `A${oeis}`, relation: 'cites' }] : [];
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const page = pageSchema.parse(JSON.parse(item.body));
    return page.items.map((entry) => {
      const copied = isLeanName(entry.id);
      return {
        native_id: entry.id,
        url: `https://lefttosolve.com/p/${encodeURIComponent(entry.id)}`,
        title: entry.title,
        fields: {
          claimed: entry.claimed,
          collection: entry.source,
          kind: entry.kind,
          prize: entry.prize,
          solved: entry.solved,
          subjects: entry.fields,
        },
        derived_from: copied ? `formal-conjectures:${entry.id}` : null,
        derived_version: copied ? page.upstream.commit : null,
      };
    });
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const value = positionOf(fields);
    const key = record.native_id;
    return {
      statements: [
        {
          key,
          role: 'main',
          label: record.title ?? key,
          kind: 'natural',
          language: 'en',
          body: null,
          identity_text: `left-to-solve:${key}`,
          lean_name: record.derived_from ? key : null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: value
        ? [
            {
              statement_key: key,
              tier: 'formal',
              value,
              original_word: originalWord(fields),
              source_url: record.url,
              // The site gives no date for a status.
              asserted_at: null,
            },
          ]
        : [],
      refs: refsOf(record),
    };
  },

  shapeOf: (item) => z.object({ items: z.array(z.unknown()) }).parse(JSON.parse(item.body)).items,

  guards: { minRecords: 50_000, maxChangePct: 5, maxGonePct: 2 },
});
