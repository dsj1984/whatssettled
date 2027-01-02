import {
  alias,
  assertion,
  change,
  claimActor,
  DIMENSION_NAMES,
  DISCREPANCY_TYPES,
  evidence,
  ID_PATTERNS,
  paper,
  paperProblem,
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
const day = z
  .union([z.iso.date(), z.iso.datetime(), z.string().regex(/^\d{4}$/)])
  .describe('A day, a time, or only a year, as the source gives it');

/** Printed on every answer, so a copy of it still says how old it is. */
const stamp = {
  data_as_of: z.iso.datetime().describe('When the newest run behind this data finished'),
  license: z.literal(LICENSE),
};

export const headline = z
  .strictObject({ rule: z.string().regex(/^[CEHIK]\d+$/), text })
  .describe(
    'What the evidence adds up to. The rules are at https://whatssettled.com/api#headlines',
  );

export const positionOut = z
  .strictObject({
    source: text,
    said_by: text.nullable().describe('Who said it, when the source passes it on'),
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

const caution = text
  .nullable()
  .describe('Set for anything about medicine or health. Show it above what you take from here');

const claimState = z.enum(['live', 'withdrawn', 'refuted', 'superseded']);
const level = z
  .int()
  .min(1)
  .max(6)
  .describe(
    'How strong the evidence for this claim is, whatever the claim covers. 1: claimed, nothing public. 2: the evidence is public. 3: only the claimant ran a computer check that passed. 4: somebody else did. 5: a named expert read it and found no issue. 6: a journal, academy or prize body accepted it',
  );
const notShown = text
  .nullable()
  .describe('Known limits: what the claim leaves out, or what nobody has confirmed');

const statementLink = z.strictObject({
  statement: statementId,
  role: statement.shape.role,
  label: text,
  lean_names: z.array(text).describe('Ask again with one of these to get exactly this statement'),
  headline,
  positions: z
    .array(positionOut.pick({ source: true, value: true, independent: true }))
    .describe('Shortened. `/statements/{id}` has them in full'),
  discrepancies: z.array(discrepancyType),
  url,
});

const claimSummary = z.strictObject({
  claim: claimId,
  title: text,
  statements: z
    .array(z.strictObject({ statement: statementId, effect: text }))
    .min(1)
    .describe('Which of the statements you asked about it covers, and what it says about each'),
  actors: z
    .array(z.strictObject({ name: text, role: claimActor.shape.role }))
    .describe('Who made it. A `submitter` registered a proof, which can be the work of others'),
  state: claimState,
  level,
  disputed: z.boolean(),
  not_shown: notShown,
  checks: z
    .array(z.strictObject({ dimension: z.enum(DIMENSION_NAMES), value: text, actor_name: text }))
    .describe('Everything on record about it besides the claim itself'),
  reviews: z
    .array(z.strictObject({ reviewer_name: text, scope: text }))
    .describe(
      'What named people have read. One that covers only a part does not count as `human_reviewed`',
    ),
  source_url: url,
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
  headline: headline
    .nullable()
    .describe('Null when the statements you asked about have different headlines'),
  vector: nullableByDimension(
    z.strictObject({
      value: text,
      actors: z.array(text).min(1),
      by_claimant_only: z.boolean(),
      asserted_at: day.nullable(),
    }),
  )
    .nullable()
    .describe(
      'About the claim with the strongest evidence. `claims` has the others. Null in a cell means that we found no record',
    ),
  claims: z
    .array(claimSummary)
    .describe(
      'Every claim about the statements you asked about. Live ones come first, then those that cover a whole statement, then the strongest',
    ),
  positions: z
    .array(positionOut)
    .nullable()
    .describe('Null when `headline` is null. Read those in `other_statements`'),
  discrepancies: z
    .array(discrepancyType)
    .describe('How the sources disagree about any of the statements you asked about'),
  other_statements: z.array(statementLink).describe('The rest of the problem'),
  advice: z.enum(Object.values(ADVICE)),
  caution,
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
  not_shown: notShown,
  source_url: url,
  state: claimState,
  level,
  disputed: z.boolean(),
  actors: z.array(z.strictObject({ id: text, name: text, role: claimActor.shape.role })),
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

export const paperOut = z
  .strictObject({
    ...paper.pick({ title: true, kind: true, url: true, version_date: true, withdrawn: true })
      .shape,
    authors: z.array(text),
    ...paperProblem.pick({
      match_rule: true,
      says: true,
      conditional: true,
      quote: true,
      read_by: true,
      read_at: true,
    }).shape,
    statements: z.array(statementId).describe('What it says it settles'),
  })
  .describe(
    'A new paper, or a post on the website of an AI lab or a mathematician, that names the problem. A computer found it and a model read the abstract or the passage. Nobody has checked it, so it is a lead and not evidence',
  );

const problemLink = z.strictObject({ id: problemId, title: text, url });

export const problemItem = problemLink.extend({
  fields: z.array(text),
  tier: z.enum(TIERS),
  caution,
  headlines: z
    .array(z.strictObject({ statement: statementId, label: text, ...headline.shape }))
    .describe('One for each main statement'),
  short_status: z
    .strictObject({ text, note: text.nullable() })
    .describe('The status in two or three words, as lists on the site show it'),
  statements: z.int().positive(),
  discrepancies: z.array(discrepancyType),
});

export const problemOut = problemItem.omit({ statements: true }).extend({
  aliases: z.array(alias.pick({ alias: true, kind: true })),
  statements: z.array(statementOut),
  claims: z.array(claimOut),
  papers: z.array(paperOut),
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

const counts = {
  problems: z
    .int()
    .nonnegative()
    .describe(
      'Everything with a page, each entry of a large collection included. Claims that wait for a check, and disputes, are neither open nor settled',
    ),
  open: z.int().nonnegative(),
  settled: z.int().nonnegative().describe('With a clear answer, yes or no'),
};
const sourcesHere = z
  .array(z.strictObject({ id: text, problems: z.int().positive() }))
  .describe(
    'What says something about these problems, by the IDs of `/sources`, the one with most first',
  );

export const domainItem = z.strictObject({
  id: text.describe('A domain groups fields. It is not a value of the filter `field`'),
  name: text,
  description: text,
  url,
  ...counts,
});
export const fieldItem = z.strictObject({
  id: text.describe(
    'A value of the filter `field` of `/problems`. A field includes its subjects. An ID can change when a subject becomes a field of its own, so read this list again instead of keeping it',
  ),
  name: text,
  description: text.nullable(),
  domain: text.nullable().describe('Null for a field so new that no domain has it yet'),
  parent: text.nullable().describe('The field that a subject belongs to. Null for a field'),
  url,
  ...counts,
  sources: sourcesHere,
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

export const fieldList = z.strictObject({
  domains: z.array(domainItem),
  items: z
    .array(fieldItem)
    .describe(
      'Fields and subjects with at least one problem. Each field comes before its subjects. A problem can be in several, so do not add up their counts',
    ),
  ...stamp,
});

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
export type FieldList = z.infer<typeof fieldList>;
export type DomainItem = z.infer<typeof domainItem>;
export type FieldItem = z.infer<typeof fieldItem>;
export type ProblemDetails = z.infer<typeof problemDetails>;
