import { defineAdapter, type FactsInput, readStatus, refFromUrl } from '@whatssettled/adapter-kit';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const date = z.iso.date();

const entrySchema = z.object({
  number: z.string().regex(/^\d+(?:-\d+)*$/),
  prize: z.string().optional(),
  informal_status: z.object({
    state: z.string(),
    last_update: date.optional(),
    note: z.string().optional(),
  }),
  formal_status: z.object({
    state: z.string(),
    last_update: date.optional(),
    note: z.string().optional(),
    url: z.url({ protocol: /^https?$/ }).optional(),
  }),
  status: z.object({ state: z.string() }),
  oeis: z.array(z.string()).default([]),
  comments: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

const fieldsSchema = z.object({
  informal_state: z.string(),
  informal_updated: date.nullable(),
  formal_state: z.string(),
  formal_updated: date.nullable(),
  formal_url: z.string().nullable(),
  oeis: z.array(z.string()),
  prize: z.string().nullable(),
  status: z.string(),
  /** Missing from versions saved before we kept it. */
  table_row: z.int().positive().optional(),
});

/**
 * SPEC 3.3. "Falsifiable", "verifiable" and "decidable" describe what kind of
 * evidence would settle a problem that nobody has settled. "Not provable" and
 * "not disprovable" are half of an independence proof, and the database's guide
 * calls those problems open:
 * https://github.com/teorth/erdosproblems/blob/main/CONTRIBUTING.md
 */
const POSITIONS = {
  open: 'open',
  falsifiable: 'open',
  verifiable: 'open',
  decidable: 'open',
  proved: 'proved',
  disproved: 'disproved',
  solved: 'solved_unspecified',
  independent: 'independent',
  'not provable': 'open',
  'not disprovable': 'open',
} as const;

/**
 * With a Lean proof on file, these mean that a solution was verified by computer
 * and that no person has read it yet, in the words of the same guide.
 */
const AWAITING_A_READER = new Set(['open', 'falsifiable', 'verifiable', 'decidable']);

const FORMAL_STATES = { unformalized: false, Lean: true } as const;

const CURRENCIES: Readonly<Record<string, string>> = { $: 'USD', '£': 'GBP', '₹': 'INR' };

function parsePrize(text: string | null): { amount: number; currency: string } | null {
  const match = /^([$£₹])(\d+)$/.exec(text ?? '');
  const currency = CURRENCIES[match?.[1] ?? ''];
  return match && currency ? { amount: Number(match[2]), currency } : null;
}

/**
 * The problem's own website stopped showing statuses on 2026-10-06, so a fact
 * links to the database's table instead, opened at one problem. The table's
 * search box also matches sequence numbers and comments, which would put other
 * problems first. Pages of one row do not.
 */
function tableUrl(row: number | undefined): string {
  const table = 'https://teorth.github.io/erdosproblems/';
  return row === undefined ? table : `${table}?page=${row}&pageSize=1`;
}

function readEntries(body: string): unknown[] {
  return z.array(z.unknown()).parse(parseYaml(body));
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  parse(item) {
    return readEntries(item.body).map((raw, index) => {
      const entry = entrySchema.parse(raw);
      return {
        native_id: entry.number,
        url: `https://www.erdosproblems.com/${entry.number}`,
        title: `Erdős Problem ${entry.number}`,
        fields: {
          comments: entry.comments ?? null,
          formal_note: entry.formal_status.note ?? null,
          formal_state: entry.formal_status.state,
          formal_updated: entry.formal_status.last_update ?? null,
          formal_url: entry.formal_status.url ?? null,
          informal_note: entry.informal_status.note ?? null,
          informal_state: entry.informal_status.state,
          informal_updated: entry.informal_status.last_update ?? null,
          // The list also holds remarks such as "N/A" and "possible".
          oeis: entry.oeis.filter((value) => /^A\d{6}$/.test(value)),
          prize: entry.prize === undefined || entry.prize === 'no' ? null : entry.prize,
          status: entry.status.state,
          table_row: index + 1,
          tags: entry.tags,
        },
        locator: { commit: item.context.commit ?? null },
      };
    });
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const key = record.native_id;
    const prize = parsePrize(fields.prize);
    const source_url = tableUrl(fields.table_row);
    const hasLeanProof = readStatus(FORMAL_STATES, fields.formal_state);
    const informal = readStatus(POSITIONS, fields.informal_state);
    const isClaimed = hasLeanProof && AWAITING_A_READER.has(fields.informal_state);
    const facts: FactsInput = {
      statements: [
        {
          key,
          role: 'main',
          label: `Erdős Problem ${key}`,
          kind: 'natural',
          language: 'en',
          // The database holds no wording, and the website's is not ours to copy.
          body: null,
          identity_text: `erdos:${key}`,
          lean_name: null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: isClaimed ? 'claimed' : informal,
          original_word: fields.status,
          source_url,
          asserted_at: (isClaimed ? fields.formal_updated : null) ?? fields.informal_updated,
        },
      ],
      prizes: prize ? [{ statement_key: key, name: 'Erdős prize', ...prize, source_url }] : [],
      refs: [
        { scheme: 'erdos', value: key, relation: 'same' },
        ...fields.oeis.map((value) => ({ scheme: 'oeis', value, relation: 'cites' }) as const),
        ...(hasLeanProof && fields.formal_url
          ? [refFromUrl(fields.formal_url, 'formal_proof')]
          : []),
      ],
    };
    return facts;
  },

  shapeOf: (item) => readEntries(item.body),

  guards: { minRecords: 1200, maxChangePct: 5, maxGonePct: 1 },
});
