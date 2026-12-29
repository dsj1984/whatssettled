import { z } from 'zod';
import { DIMENSION_NAMES, isDimensionValue } from './dimensions.ts';
import { GUESS_EVIDENCE } from './guesses.ts';
import { ID_PATTERNS } from './ids.ts';
import { jsonObject } from './json.ts';
import { TIERS } from './vocab/index.ts';

// Row schemas for every table in SPEC 3.8. Field names are the SQL column
// names, and also the keys in the NDJSON files and the API.

const text = z.string().min(1);
const slug = z.string().regex(ID_PATTERNS.slug);
const problemId = z.string().regex(ID_PATTERNS.problem);
const statementId = z.string().regex(ID_PATTERNS.statement);
const statementVersionId = z.string().regex(ID_PATTERNS.statementVersion);
const claimId = z.string().regex(ID_PATTERNS.claim);
const evidenceId = z.string().regex(ID_PATTERNS.evidence);
const reviewId = z.string().regex(ID_PATTERNS.review);
const positionIdText = z.string().regex(ID_PATTERNS.position);
const sourceRecordIdText = z.string().regex(ID_PATTERNS.sourceRecord);
const sourceRecordVersionIdText = z.string().regex(ID_PATTERNS.sourceRecordVersion);
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

/** Links are shown to readers, so schemes such as `javascript:` must never get in. */
const webUrl = z.url({ protocol: /^https?$/ });
/** When we did something. Always known, always UTC. */
const timestamp = z.iso.datetime();
/** When a source says something happened. Often only a day, and for a paper only a year. */
const sourceDate = z.union([z.iso.date(), z.iso.datetime(), z.string().regex(/^\d{4}$/)]);

export const SOURCE_STATES = [
  'candidate',
  'shadow',
  'live',
  'degraded',
  'retired',
  'hidden',
] as const;

/** How often a source is checked. Checks happen in the scheduled runs, four times a day. */
export const CADENCES = ['every-run', 'daily', 'weekly', 'monthly'] as const;

export const source = z.strictObject({
  id: slug,
  name: text,
  home_url: webUrl,
  license_spdx: text.nullable(),
  license_note: text.nullable(),
  attribution: text,
  kind: z.enum(['registry', 'claimant', 'checker', 'prize_body', 'index', 'curated', 'reference']),
  upstream_id: slug.nullable(),
  stale_after_h: z.int().positive(),
  adapter_kind: z.enum(['git', 'json-api', 'file', 'tap', 'feed', 'html', 'none']),
  mode: z.enum(['sweep', 'lookup']),
  /** Null in rows saved before the schedule was recorded. */
  cadence: z.enum(CADENCES).nullable().default(null),
  state: z.enum(SOURCE_STATES),
});

export const run = z.strictObject({
  id: z.ulid(),
  source_id: slug,
  started_at: timestamp,
  finished_at: timestamp.nullable(),
  outcome: z.enum(['ok', 'partial', 'failed', 'unchanged', 'held']),
  upstream_version: text.nullable(),
  parser_version: text,
  counts_json: z.record(z.string(), z.number()),
  error: text.nullable(),
});

export const snapshot = z.strictObject({
  sha256,
  run_id: z.ulid(),
  source_id: slug,
  r2_key: text,
  url: webUrl,
  bytes: z.int().nonnegative(),
  fetched_at: timestamp,
});

export const sourceRecord = z.strictObject({
  id: sourceRecordIdText,
  source_id: slug,
  native_id: text,
  url: webUrl,
  first_seen: timestamp,
  last_seen: timestamp,
  gone_at: timestamp.nullable(),
});

export const sourceRecordVersion = z.strictObject({
  id: sourceRecordVersionIdText,
  source_record_id: sourceRecordIdText,
  content_hash: sha256,
  snapshot_sha256: sha256.nullable(),
  run_id: z.ulid(),
  title: text.nullable(),
  fields_json: jsonObject,
  derived_from: sourceRecordIdText.nullable(),
  derived_version: text.nullable(),
  observed_at: timestamp,
});

export const field = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/),
  parent_id: text.nullable(),
  name: text,
  scheme_code: text.nullable(),
  openalex_id: text.nullable(),
  tier: z.enum(TIERS),
});

export const problem = z.strictObject({
  id: problemId,
  slug,
  title: text,
  lifecycle: z.enum(['active', 'merged', 'split', 'removed']),
  successor_id: problemId.nullable(),
  featured_rank: z.int().positive().nullable(),
  created_at: timestamp,
});

export const problemField = z.strictObject({ problem_id: problemId, field_id: text });

export const alias = z.strictObject({
  problem_id: problemId,
  alias: text,
  norm: text,
  kind: z.enum(['name', 'abbreviation', 'lean_name', 'source_id', 'external_id']),
});

export const statement = z.strictObject({
  id: statementId,
  problem_id: problemId,
  role: z.enum(['main', 'part', 'variant', 'special_case', 'generalization']),
  label: text,
  sort: z.int(),
  lifecycle: z.enum(['active', 'merged', 'removed']),
  successor_id: statementId.nullable(),
});

export const statementVersion = z.strictObject({
  id: statementVersionId,
  statement_id: statementId,
  kind: z.enum(['formal', 'natural']),
  language: text,
  /** Null when the license forbids showing the text. */
  body: text.nullable(),
  norm_hash: sha256,
  lean_name: text.nullable(),
  context_json: jsonObject,
  translates_id: statementVersionId.nullable(),
  source_record_version_id: sourceRecordVersionIdText.nullable(),
  license_spdx: text.nullable(),
  created_at: timestamp,
});

export const actor = z.strictObject({
  id: slug,
  name: text,
  kind: z.enum(['person', 'team', 'organization', 'ai_system', 'tool', 'site']),
  url: webUrl.nullable(),
  operator_id: slug.nullable(),
});

export const claim = z.strictObject({
  id: claimId,
  kind: z.enum(['result', 'fidelity', 'relation']),
  title: text,
  claimed_at: sourceDate.nullable(),
  not_shown: text.nullable(),
  source_url: webUrl,
  source_record_id: sourceRecordIdText.nullable(),
  supersedes_id: claimId.nullable(),
});

export const claimActor = z.strictObject({
  claim_id: claimId,
  actor_id: slug,
  role: z.enum(['claimant', 'formalizer', 'submitter']),
});

export const claimStatement = z.strictObject({
  claim_id: claimId,
  statement_version_id: statementVersionId,
  /** Checked by tier when the database is built, because the tier is on the field. */
  effect: text,
  match_rule: text,
});

export const evidence = z.strictObject({
  id: evidenceId,
  claim_id: claimId,
  kind: z.enum(['paper', 'lean_proof', 'checker_log', 'computation', 'dataset', 'web_page']),
  url: webUrl,
  version_ref: text.nullable(),
  external_id: text.nullable(),
  details_json: jsonObject,
  stance: z.enum(['supports', 'attacks']),
});

export const review = z.strictObject({
  id: reviewId,
  claim_id: claimId,
  reviewer_id: slug,
  scope: text,
  url: webUrl,
  reviewed_at: sourceDate.nullable(),
});

export const METHODS = [
  'reported',
  'ran_checker',
  'read',
  'extracted_by_model',
  'curated',
  'derived',
] as const;

export const assertion = z
  .strictObject({
    id: z.string().regex(ID_PATTERNS.assertion),
    claim_id: claimId.nullable(),
    statement_version_id: statementVersionId.nullable(),
    dimension: z.enum(DIMENSION_NAMES),
    value: text,
    actor_id: slug,
    method: z.enum(METHODS),
    method_detail: text.nullable(),
    evidence_id: evidenceId.nullable(),
    review_id: reviewId.nullable(),
    source_record_version_id: sourceRecordVersionIdText.nullable(),
    source_url: webUrl,
    asserted_at: sourceDate.nullable(),
    observed_at: timestamp,
  })
  .refine((row) => row.claim_id !== null || row.statement_version_id !== null, {
    error: 'An assertion needs a claim or a statement version',
  })
  .refine((row) => isDimensionValue(row.dimension, row.value), {
    error: 'The value is not one this dimension allows',
    path: ['value'],
  });

export const position = z.strictObject({
  id: positionIdText,
  statement_id: statementId,
  source_id: slug,
  /** Checked by tier when the database is built, because the tier is on the field. */
  value: text,
  original_word: text,
  match_rule: text,
  /** Set when the source passes on the verdict of somebody else. */
  said_by: slug.nullable().default(null),
  derived_from_position: positionIdText.nullable(),
  source_record_version_id: sourceRecordVersionIdText.nullable(),
  source_url: webUrl,
  asserted_at: sourceDate.nullable(),
  observed_at: timestamp,
});

export const relation = z.strictObject({
  from_statement: statementId,
  to_statement: statementId,
  kind: z.enum([
    'equivalent',
    'implies',
    'special_case_of',
    'generalizes',
    'variant_of',
    'negation_of',
    'split_from',
  ]),
  evidence_url: webUrl.nullable(),
  decided_by: text,
  decided_at: timestamp,
});

export const matchDecision = z.strictObject({
  id: text,
  left_ref: text,
  right_ref: text,
  score: z.number().min(0).max(1),
  signals_json: jsonObject,
  state: z.enum(['queued', 'same', 'variant', 'different', 'expired']),
  decided_by: slug.nullable(),
  decided_at: timestamp.nullable(),
});

export const prize = z.strictObject({
  id: slug,
  statement_id: statementId,
  name: text,
  amount: z.int().positive().nullable(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
  body_id: slug.nullable(),
  source_url: webUrl,
});

/** `paper`: from a server for papers. `post`: from the website of an AI lab or a mathematician. */
export const PAPER_KINDS = ['paper', 'post'] as const;

/** A paper or post found by a feed. It is a lead: nobody we read has vouched for it. SPEC 4.12. */
export const paper = z.strictObject({
  id: sourceRecordIdText,
  source_id: slug,
  kind: z.enum(PAPER_KINDS).default('paper'),
  title: text,
  authors_json: z.array(text),
  url: webUrl,
  /** Date of the version we read last. arXiv does not give the first one in its feed. */
  version_date: z.iso.date(),
  withdrawn: z.boolean(),
  found_at: timestamp,
});

/** What an automatic reader took from the abstract. It never counts as a check. */
export const PAPER_SAYS = ['settles', 'partial', 'about', 'mentions'] as const;

export const paperProblem = z.strictObject({
  paper_id: sourceRecordIdText,
  problem_id: problemId,
  /**
   * `number`: it gives the number of the problem. `name`: it uses its name, and a model agreed
   * or, for a paper of a source we read, has not looked yet.
   */
  match_rule: z.enum(['number', 'name']),
  /** Null until it has been read. */
  says: z.enum(PAPER_SAYS).nullable(),
  /** It settles or advances the question only if something else unproved is true. */
  conditional: z.boolean(),
  /** The statements it says it settles. */
  statement_ids_json: z.array(statementId),
  /** The authors' own words, copied from the title or the abstract. */
  quote: text.nullable(),
  read_by: text.nullable(),
  read_at: timestamp.nullable(),
});

const cited = z.strictObject({ text, cites: z.array(text) });

/** There is deliberately no field for status: pages render it from data. See SPEC 4.6. */
export const explanationBody = z.strictObject({
  one_line: cited,
  /** The full question with its formulas, in our own words, where no source's may be shown. */
  exact_statement: z.array(cited).min(1).optional(),
  what_is_asked: z.array(cited).min(1),
  why_it_matters: z.array(cited).min(1),
  real_world: z.strictObject({
    kind: z.enum(['direct', 'indirect', 'none_known']),
    text: z.array(cited).min(1),
  }),
  parts: z.array(z.strictObject({ statement_id: statementId, plain: cited })),
  terms: z.array(z.strictObject({ term: text, meaning: text })).max(6),
});

/** A source an explanation cites. `id` is what `cites` refers to. */
export const citation = z.strictObject({ id: text, title: text, url: webUrl });

export const explanation = z.strictObject({
  id: z.string().regex(ID_PATTERNS.explanation),
  problem_id: problemId,
  language: z.string().regex(/^[a-z]{2}$/),
  version: z.int().positive(),
  body_json: explanationBody,
  citations_json: z.array(citation),
  based_on_json: z.array(statementVersionId),
  state: z.enum(['draft', 'ai_checked', 'human_reviewed', 'out_of_date', 'withdrawn']),
  model: text.nullable(),
  prompt_version: text.nullable(),
  reviewer_id: slug.nullable(),
  created_at: timestamp,
});

/**
 * One line that says what a problem asks, for problems without an explanation.
 * A new text replaces the old one, so there is one row per problem and language.
 */
export const question = z.strictObject({
  problem_id: problemId,
  language: z.string().regex(/^[a-z]{2}$/),
  text,
  based_on_json: z.array(statementVersionId),
  state: z.enum(['ai_checked', 'out_of_date', 'withdrawn']),
  model: text,
  prompt_version: text,
  created_at: timestamp,
});

/**
 * An open problem that a computer could settle, found by a model. `calculation`: a finite
 * calculation gives the full answer. `example`: one finite object would settle it, and a
 * program could check that object completely. One row per problem.
 */
export const computerCheck = z.strictObject({
  problem_id: problemId,
  kind: z.enum(['calculation', 'example']),
  /** What the program would check or calculate. */
  object: text,
  based_on_json: z.array(statementVersionId),
  state: z.enum(['ai_checked', 'out_of_date', 'withdrawn']),
  model: text,
  prompt_version: text,
  created_at: timestamp,
});

/**
 * The answer to a settled question, in one or two short paragraphs from the sources it cites.
 * It answers the opening question of one explanation, and shows only beside that version.
 */
export const outcome = z.strictObject({
  problem_id: problemId,
  explanation_id: z.string().regex(ID_PATTERNS.explanation),
  body_json: z.array(cited).min(1),
  citations_json: z.array(citation),
  based_on_json: z.array(statementVersionId),
  state: z.enum(['ai_checked', 'out_of_date', 'withdrawn']),
  model: text,
  prompt_version: text,
  created_at: timestamp,
});

/**
 * One sentence that says what a part of a problem claims, for a part whose name comes from
 * code and that no explanation describes. One row per statement.
 */
export const partSentence = z.strictObject({
  statement_id: statementId,
  text,
  based_on_json: z.array(statementVersionId),
  state: z.enum(['ai_checked', 'out_of_date', 'withdrawn']),
  model: text,
  prompt_version: text,
  created_at: timestamp,
});

/**
 * The last thing that happened to a well-known question, from a page that somebody read.
 * It changes no status. A newer one takes its place.
 */
export const news = z.strictObject({
  problem_id: problemId,
  /** The day it was announced or published. */
  dated: z.iso.date(),
  text,
  source_title: text,
  source_url: webUrl,
  created_at: timestamp,
});

/** What a guess can be about. */
export const GUESS_KINDS = ['settled_year'] as const;

/**
 * The best guess at a value that no source of ours gives, with how far to rely on it. It never
 * changes a status, and what a source says always goes first.
 */
export const guess = z
  .strictObject({
    problem_id: problemId,
    kind: z.enum(GUESS_KINDS),
    best: z.int(),
    earliest: z.int(),
    latest: z.int(),
    /** In percent: how often guesses with this evidence were right when we knew the answer. */
    confidence: z.int().min(0).max(100),
    evidence: z.enum(GUESS_EVIDENCE),
    /** The passages that code found in their texts, word for word. */
    quotes_json: z.array(z.strictObject({ url: webUrl, quote: text })),
    model: text,
    prompt_version: text,
    created_at: timestamp,
  })
  .refine(({ best, earliest, latest }) => earliest <= best && best <= latest, {
    message: 'The best guess lies outside its own range',
  });

export const correction = z.strictObject({
  id: text,
  subject_ref: text,
  what_was_wrong: text,
  what_changed: text,
  reported_url: webUrl.nullable(),
  corrected_at: timestamp,
});

export const DISCREPANCY_TYPES = [
  'stale_copy',
  'variant_mismatch',
  'prize_lag',
  'position_conflict',
  'review_pending',
  'evidence_ahead',
  'internal_conflict',
  'claim_disputed',
] as const;

export const discrepancy = z.strictObject({
  id: text,
  statement_id: statementId,
  type: z.enum(DISCREPANCY_TYPES),
  left_position: positionIdText.nullable(),
  right_ref: text,
  first_seen: timestamp,
  closed_at: timestamp.nullable(),
  rule_version: z.int().positive(),
});

/** One actor's current value on one dimension, with where it came from. */
export const vectorEntry = z.strictObject({
  assertion_id: z.string().regex(ID_PATTERNS.assertion),
  value: text,
  actor_id: slug,
  by_claimant: z.boolean(),
  method: z.enum(METHODS),
  method_detail: text.nullable(),
  source_url: webUrl,
  asserted_at: sourceDate.nullable(),
  observed_at: timestamp,
});

/** The combined value to show, and everyone behind it. Null means no record. */
export const vectorCell = z.strictObject({ value: text, entries: z.array(vectorEntry).min(1) });

const NO_CELLS = Object.fromEntries(DIMENSION_NAMES.map((dimension) => [dimension, null]));

/** A row saved before a dimension existed has no record of it. */
export const statusVector = z.preprocess(
  (cells) => (typeof cells === 'object' ? { ...NO_CELLS, ...cells } : cells),
  z.record(z.enum(DIMENSION_NAMES), vectorCell.nullable()),
);

export const statementStatus = z.strictObject({
  statement_id: statementId,
  headline_rule: text,
  headline_text: text,
  best_claim_id: claimId.nullable(),
  vector_json: statusVector,
  rule_version: z.int().positive(),
});

export const change = z.strictObject({
  id: text,
  statement_id: statementId,
  at: timestamp,
  kind: z.enum(['headline', 'assertion', 'position', 'discrepancy', 'correction']),
  before_text: text.nullable(),
  after_text: text,
  source_url: webUrl,
});

export type Source = z.infer<typeof source>;
export type Run = z.infer<typeof run>;
export type Snapshot = z.infer<typeof snapshot>;
export type SourceRecord = z.infer<typeof sourceRecord>;
export type SourceRecordVersion = z.infer<typeof sourceRecordVersion>;
export type Field = z.infer<typeof field>;
export type Problem = z.infer<typeof problem>;
export type ProblemField = z.infer<typeof problemField>;
export type Alias = z.infer<typeof alias>;
export type Statement = z.infer<typeof statement>;
export type StatementVersion = z.infer<typeof statementVersion>;
export type Actor = z.infer<typeof actor>;
export type Claim = z.infer<typeof claim>;
export type ClaimActor = z.infer<typeof claimActor>;
export type ClaimStatement = z.infer<typeof claimStatement>;
export type Evidence = z.infer<typeof evidence>;
export type Review = z.infer<typeof review>;
export type Assertion = z.infer<typeof assertion>;
export type Position = z.infer<typeof position>;
export type Relation = z.infer<typeof relation>;
export type MatchDecision = z.infer<typeof matchDecision>;
export type Prize = z.infer<typeof prize>;
export type Paper = z.infer<typeof paper>;
export type ComputerCheck = z.infer<typeof computerCheck>;
export type Outcome = z.infer<typeof outcome>;
export type PartSentence = z.infer<typeof partSentence>;
export type News = z.infer<typeof news>;
export type Guess = z.infer<typeof guess>;
export type PaperProblem = z.infer<typeof paperProblem>;
export type ExplanationBody = z.infer<typeof explanationBody>;
export type Citation = z.infer<typeof citation>;
export type Explanation = z.infer<typeof explanation>;
export type Question = z.infer<typeof question>;
export type Correction = z.infer<typeof correction>;
export type Discrepancy = z.infer<typeof discrepancy>;
export type VectorEntry = z.infer<typeof vectorEntry>;
export type VectorCell = z.infer<typeof vectorCell>;
export type StatusVector = z.infer<typeof statusVector>;
export type StatementStatus = z.infer<typeof statementStatus>;
export type Change = z.infer<typeof change>;
