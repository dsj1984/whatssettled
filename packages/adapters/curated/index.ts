import {
  claimSubject,
  defineAdapter,
  type EvidenceInput,
  evidenceInput,
  type FactsInput,
  nameActor,
  readStatus,
} from '@whatssettled/adapter-kit';
import { parse } from 'yaml';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const webUrl = z.url({ protocol: /^https$/ });
const RECHECK_DAYS = 90;

const fieldsShape = {
  /** Who made the claim. Only for a claim that no other source lists. */
  by: z.array(z.string().min(1)).default([]),
  role: z.enum(['claimant', 'formalizer']).default('claimant'),
  claimed_on: z.iso.date().nullable().default(null),
  same_as: z.string().nullable().default(null),
  about: z.array(claimSubject).default([]),
  not_shown: z.string().nullable().default(null),
  evidence: z
    .array(
      z.strictObject({
        kind: evidenceInput.shape.kind,
        url: webUrl,
        commit: z.string().nullable().default(null),
        against: z.boolean().default(false),
      }),
    )
    .default([]),
  findings: z
    .array(
      z.strictObject({
        by: z.string().min(1),
        found: z.string().min(1),
        on: z.iso.date(),
        how: z.string().nullable().default(null),
        /** When it is not on the page of the entry. */
        url: webUrl.nullable().default(null),
      }),
    )
    .min(1),
  read_on: z.iso.date(),
};
const fieldsSchema = z.object({ ...fieldsShape, recheck_after: z.iso.date() });

const entrySchema = z
  .strictObject({
    ...fieldsShape,
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    title: z.string().min(1),
    url: webUrl,
    recheck_after: z.iso.date().optional(),
  })
  .refine((entry) => (entry.same_as === null) === entry.by.length > 0, {
    error: 'An entry names another claim in `same_as` or says who made its own in `by`',
  });

/** What a finding says, as values of our dimensions. */
const FOUND = {
  full_proof: [['formalized', 'full_proof', 'reported']],
  partial_proof: [['formalized', 'partial_proof', 'reported']],
  /** Somebody else ran the published proof again. */
  recheck_passed: [
    ['machine_checked', 'passed', 'ran_checker'],
    ['replicated', 'passed', 'ran_checker'],
  ],
  recheck_failed: [
    ['machine_checked', 'failed', 'ran_checker'],
    ['replicated', 'failed', 'ran_checker'],
  ],
  read_no_issue: [['human_reviewed', 'no_issue_found', 'read']],
  read_issue: [['human_reviewed', 'issue_found', 'read']],
  disputed: [['refuted', 'disputed', 'reported']],
  refuted: [['refuted', 'refuted', 'reported']],
  rebutted: [['refuted', 'rebutted', 'reported']],
  accepted: [['community_accepted', 'accepted', 'reported']],
} as const;

function daysAfter(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return z
      .array(entrySchema)
      .parse(parse(item.body))
      .map(({ id, url, title, ...fields }) => ({
        native_id: id,
        url,
        title,
        fields: {
          ...fields,
          recheck_after: fields.recheck_after ?? daysAfter(fields.read_on, RECHECK_DAYS),
        },
      }));
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const key = 'claim';
    const authors = fields.by.map((name) => nameActor(name));
    const actors = new Map(authors.map((actor) => [actor.id, actor]));
    const assertions: NonNullable<FactsInput['assertions']> = [];
    const [author] = authors;
    if (author) {
      assertions.push({
        claim_key: key,
        dimension: 'claimed',
        value: 'asserted',
        actor_id: author.id,
        method: 'curated',
        method_detail: null,
        evidence_key: null,
        source_url: record.url,
        asserted_at: fields.claimed_on,
      });
    }
    for (const { by, found, on, how, url } of fields.findings) {
      const actor = nameActor(by);
      actors.set(actor.id, actor);
      for (const [dimension, value, method] of readStatus(FOUND, found)) {
        assertions.push({
          claim_key: key,
          dimension,
          value,
          actor_id: actor.id,
          method,
          method_detail: how,
          evidence_key: null,
          source_url: url ?? record.url,
          asserted_at: on,
        });
      }
    }
    const [firstFinding] = fields.findings;
    return {
      actors: [...actors.values()],
      claims: [
        {
          key,
          kind: 'result',
          title: record.title ?? record.native_id,
          claimed_at: fields.claimed_on,
          not_shown: fields.not_shown,
          source_url: record.url,
          // The claim this belongs to has its own claimants, so these are not used.
          actor_ids: author
            ? authors.map((actor) => actor.id)
            : [nameActor(firstFinding?.by ?? '').id],
          actor_role: fields.role,
          same_as: fields.same_as,
          about: fields.about,
        },
      ],
      evidence: fields.evidence.map(
        ({ kind, url, commit, against }): EvidenceInput => ({
          key: url,
          claim_key: key,
          kind,
          url,
          version_ref: commit,
          external_id: null,
          details_json: {},
          stance: against ? 'attacks' : 'supports',
        }),
      ),
      assertions,
    };
  },

  shapeOf: () => [],

  guards: { minRecords: 1, maxChangePct: 20, maxGonePct: 20 },
});
