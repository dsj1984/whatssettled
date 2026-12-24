import {
  alias,
  assertion,
  change,
  DIMENSION_NAMES,
  DISCREPANCY_TYPES,
  evidence,
  ID_PATTERNS,
  position,
  prize,
  relation,
  review,
  run,
  source,
  statement,
  statementVersion,
  TIERS,
  vectorCell,
  vectorEntry,
} from '@whatssettled/core';
import { z } from 'zod';
import { ADVICE, LICENSE } from './advice.ts';

// The shape of every answer. The build checks each stored answer against these,
// and the OpenAPI document is made from them. The Worker imports only the types.
// Within v1, fields are added and never removed or given another meaning.

const text = z.string().min(1);
const problemId = z.string().regex(ID_PATTERNS.problem);
const statementId = z.string().regex(ID_PATTERNS.statement);
const claimId = z.string().regex(ID_PATTERNS.claim);
const url = z.url();
const day = z.union([z.iso.date(), z.iso.datetime()]);

/** Printed on every answer, so a copy of it still says how old it is. */
const stamp = {
  data_as_of: z.iso.datetime().describe('When the newest run behind this data finished'),
  license: z.literal(LICENSE),
};

export const headline = z
  .strictObject({ rule: z.string().regex(/^H\d+$/), text })
  .describe('What the evidence adds up to. The rules are at https://whatssettled.com/how-it-works');

export const positionOut = z
  .strictObject({
    source: text,
    value: position.shape.value,
    original_word: text.describe("The source's own word"),
    independent: z.boolean().describe('False when the source copied another one'),
    derived_from: text.nullable().describe('The source it copied'),
    derived_version: text.nullable(),
    match_rule: text.nullable().describe('How the entry was matched to the statement'),
    source_url: url,
    asserted_at: day.nullable(),
    observed_at: z.iso.datetime(),
  })
  .describe('What a registry says about the statement now');

export const discrepancyType = z.enum(DISCREPANCY_TYPES);
const nullableByDimension = <T extends z.ZodType>(cell: T) =>
  z.strictObject(
    Object.fromEntries(DIMENSION_NAMES.map((name) => [name, cell.nullable()])) as Record<
      (typeof DIMENSION_NAMES)[number],
      z.ZodNullable<T>
    >,
  );

const statementLink = z.strictObject({
  statement: statementId,
  role: statement.shape.role,
  label: text,
  headline,
  url,
});

export const status = z.strictObject({
  ref: text.describe('What you asked for'),
  field: text.nullable(),
  tier: z.enum(TIERS).nullable(),
  title: text,
  label: text.nullable().describe('Which part or variant of the problem this is about'),
  match: z.strictObject({
    statement: statementId.nullable(),
    problem: problemId.nullable(),
    scope: z
      .enum(['statement', 'problem', 'record'])
      .describe(
        '`statement`: the answer is about exactly this statement. `problem`: the identifier names a problem with several statements. The answer is about the one in `statement`, or about none of them when their status differs. Read `other_statements`. `record`: a source lists it, and we have not matched it',
      ),
    rule: text.nullable().describe('How the identifier was tied to the statement'),
    record: text.nullable().describe('The source entry it names'),
    redirected_from: text.nullable().describe('The ID you used, when it was merged into another'),
  }),
  headline: headline.nullable(),
  vector: nullableByDimension(
    z.strictObject({
      value: text,
      actors: z.array(text).min(1),
      by_claimant_only: z.boolean(),
      asserted_at: day.nullable(),
    }),
  )
    .nullable()
    .describe('Null in a cell means that we found no record'),
  positions: z.array(positionOut),
  discrepancies: z.array(discrepancyType),
  other_statements: z.array(statementLink).describe('The rest of the problem'),
  advice: z.enum(Object.values(ADVICE)),
  url,
  ...stamp,
});

const namedEntry = vectorEntry.extend({ actor_name: text });

export const statementOut = z.strictObject({
  id: statementId,
  problem: problemId,
  role: statement.shape.role,
  label: text,
  url,
  headline,
  best_claim: claimId.nullable(),
  vector: nullableByDimension(vectorCell.extend({ entries: z.array(namedEntry).min(1) })),
  positions: z.array(positionOut),
  discrepancies: z.array(discrepancyType),
  claims: z.array(z.strictObject({ claim: claimId, effect: text, match_rule: text })),
  versions: z.array(
    z.strictObject({
      id: statementVersion.shape.id,
      kind: statementVersion.shape.kind,
      language: text,
      body: text.nullable().describe('Null when the license does not let us show the text'),
      lean_name: text.nullable(),
      license_spdx: text.nullable(),
      source_url: url.nullable(),
      created_at: z.iso.datetime(),
    }),
  ),
  relations: z.array(relation.pick({ from_statement: true, to_statement: true, kind: true })),
  prizes: z.array(prize.omit({ statement_id: true })),
});

// Its cross-field rules were checked when the database was built.
const { claim_id: _, ...assertionShape } = assertion.shape;

export const claimOut = z.strictObject({
  id: claimId,
  kind: z.enum(['result', 'fidelity', 'relation']),
  title: text,
  url,
  claimed_at: day.nullable(),
  not_shown: text.nullable().describe('What the claimants say they do not show'),
  source_url: url,
  state: z.enum(['live', 'withdrawn', 'refuted', 'superseded']),
  level: z.int().min(1).max(6).describe('How strong the evidence is, from 1 to 6'),
  disputed: z.boolean(),
  actors: z.array(z.strictObject({ id: text, name: text, role: text })),
  statements: z.array(
    z.strictObject({ statement: statementId, version: text, effect: text, match_rule: text }),
  ),
  evidence: z.array(
    evidence
      .omit({ claim_id: true })
      .extend({ details_json: z.record(z.string(), z.unknown()).describe('Differs by source') }),
  ),
  assertions: z.array(z.strictObject({ ...assertionShape, actor_name: text })),
  reviews: z.array(review.omit({ claim_id: true }).extend({ reviewer_name: text })),
});

const problemLink = z.strictObject({ id: problemId, title: text, url });

export const problemItem = problemLink.extend({
  fields: z.array(text),
  tier: z.enum(TIERS),
  headlines: z
    .array(z.strictObject({ statement: statementId, label: text, ...headline.shape }))
    .describe('One for each main statement'),
  statements: z.int().positive(),
  discrepancies: z.array(discrepancyType),
});

export const problemOut = problemItem.omit({ statements: true }).extend({
  aliases: z.array(alias.pick({ alias: true, kind: true })),
  statements: z.array(statementOut),
  claims: z.array(claimOut),
});

const redirected = { redirected_from: text.nullable() };
export const problemAnswer = problemOut.extend({ ...redirected, ...stamp });
export const statementAnswer = statementOut.extend({
  problem_title: text,
  ...redirected,
  ...stamp,
});
export const claimAnswer = claimOut.extend(stamp);

export const discrepancyItem = z.strictObject({
  id: text,
  type: discrepancyType,
  problem: problemLink,
  statement: statementId,
  label: text,
  url,
  left: positionOut.nullable().describe('The source that is behind, or the first of two'),
  right: z.union([positionOut, z.strictObject({ claim: claimId, title: text, source_url: url })]),
  first_seen: z.iso.datetime(),
});

export const changeItem = change.omit({ statement_id: true }).extend({
  problem: problemLink,
  statement: statementId,
  label: text,
  url,
});

export const sourceItem = source
  .pick({
    id: true,
    name: true,
    home_url: true,
    kind: true,
    state: true,
    license_spdx: true,
    license_note: true,
    attribution: true,
  })
  .extend({
    copies_from: text.nullable(),
    records: z.int().nonnegative(),
    last_run: run.pick({ finished_at: true, outcome: true, upstream_version: true }).nullable(),
  });

const pageOf = <T extends z.ZodType>(item: T) =>
  z.strictObject({
    items: z.array(item),
    total: z.int().nonnegative(),
    next_cursor: text.nullable().describe('Null on the last page'),
    ...stamp,
  });

export const problemList = pageOf(problemItem);
export const discrepancyList = pageOf(discrepancyItem);
export const changeList = pageOf(changeItem);
export const sourceList = z.strictObject({ items: z.array(sourceItem), ...stamp });

/** RFC 9457. */
export const problemDetails = z.object({
  type: url,
  title: text,
  status: z.int(),
  detail: text.optional(),
  ref: text.optional(),
  advice: text.optional(),
  candidates: z
    .array(z.strictObject({ ref: text, title: text, url }))
    .optional()
    .describe('What the identifier could mean. Ask again with one of these'),
});

export type Position = z.infer<typeof positionOut>;
export type Status = z.infer<typeof status>;
export type StatementOut = z.infer<typeof statementOut>;
export type ClaimOut = z.infer<typeof claimOut>;
export type ProblemItem = z.infer<typeof problemItem>;
export type ProblemOut = z.infer<typeof problemOut>;
export type DiscrepancyItem = z.infer<typeof discrepancyItem>;
export type ChangeItem = z.infer<typeof changeItem>;
export type SourceItem = z.infer<typeof sourceItem>;
export type ProblemDetails = z.infer<typeof problemDetails>;
