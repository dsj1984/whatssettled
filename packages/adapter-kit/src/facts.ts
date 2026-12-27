import {
  DIMENSION_NAMES,
  ID_PATTERNS,
  isDimensionValue,
  isPositionValue,
  jsonObject,
  TIERS,
} from '@whatssettled/core';
import { z } from 'zod';

/**
 * What an adapter says about one record. Nothing here has one of our IDs:
 * deciding which problem a statement belongs to is the resolver's job, and it
 * works from `refs`. Names match the columns in packages/core/src/records.ts.
 */

const text = z.string().min(1);
const webUrl = z.url({ protocol: /^https?$/ });
const sourceDate = z.union([z.iso.date(), z.iso.datetime(), z.string().regex(/^\d{4}$/)]);

export const statementInput = z.strictObject({
  /** Names the statement within this record, so a position can point at it. */
  key: text,
  /** A hint. The resolver may decide otherwise once it sees the whole problem. */
  role: z.enum(['main', 'part', 'variant', 'special_case', 'generalization']),
  label: text,
  kind: z.enum(['formal', 'natural']),
  language: text,
  /** Null when we may not store the text. */
  body: text.nullable(),
  /** The text that identifies the wording. Hashed after white space is collapsed. */
  identity_text: text,
  lean_name: text.nullable(),
  context_json: jsonObject,
  license_spdx: text.nullable(),
});

export const positionInput = z.strictObject({
  statement_key: text,
  tier: z.enum(TIERS),
  value: text,
  /** The source's own word, shown to readers beside ours. */
  original_word: text,
  source_url: webUrl,
  asserted_at: sourceDate.nullable(),
  /** An actor of this record, when the source passes on the verdict of somebody else. */
  said_by: text.nullable().default(null),
});

export const prizeInput = z.strictObject({
  statement_key: text,
  name: text,
  amount: z.int().positive(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  source_url: webUrl,
});

export const externalRef = z.strictObject({
  scheme: z.enum([
    'lean-decl',
    'erdos',
    'oeis',
    'palomar',
    'doi',
    'arxiv',
    'openalex',
    /** See `animalNameKey`. */
    'animal-name',
    'url',
  ]),
  value: text,
  /**
   * `same`: the source says this is the same thing.
   * `formal_proof`: a proof of the statement is said to be there.
   * `cites`: background reading.
   */
  relation: z.enum(['same', 'formal_proof', 'cites']),
});

/** A person, organization or tool that a record names. IDs come from `nameActor`. */
export const actorInput = z.strictObject({
  id: z.string().regex(ID_PATTERNS.slug),
  name: text,
  kind: z.enum(['person', 'team', 'organization', 'ai_system', 'tool', 'site']),
  url: webUrl.nullable().default(null),
  /** Who runs an AI system or tool. It then never counts as independent of them. */
  operator_id: z.string().regex(ID_PATTERNS.slug).nullable().default(null),
});

/** What a claim says about a statement, for a source that names the statement itself. */
const leanSubject = z.strictObject({
  lean_name: text,
  /** The file in Formal Conjectures, when the source gives the name without its namespace. */
  file: text.nullable().default(null),
  effect: z.enum(['proves', 'disproves', 'partial', 'independent']),
});
/** The same for a page that a source made. The effect is a word of the page's tier. */
const pageSubject = z.strictObject({ page: text, effect: text });
export const claimSubject = z.union([leanSubject, pageSubject]);

const pageKeyInput = z.string().regex(/^[a-z][a-z0-9-]*:\S(?:.*\S)?$/);

/**
 * Asks for a page with one statement about the thing this record lists. Leave it out
 * for a source that only says something about problems that others list.
 */
export const pageInput = z.strictObject({
  /**
   * Names the thing itself in a scheme that others can use too, such as
   * `exoplanet:kepler-22-b`. Records with the same key share a page, whatever their
   * source. It decides the number of the page, so it must never change.
   */
  key: pageKeyInput,
  title: text,
  /** Other names that readers may search for. */
  names: z.array(text).default([]),
  /** What the one statement is called. */
  label: text.default('The claim'),
  /**
   * Subfields in OpenAlex, such as `3103`, the main one first, all of one tier. Also
   * classes of the MSC for mathematics, such as `msc:68`, and fields that OpenAlex does
   * not have, such as `own:verified-software`. The tables are in core/src/fields.ts.
   */
  subfields: z.array(z.string().regex(/^(?:\d{4}|msc:\d{2}[A-Z]?|own:[a-z-]+)$/)).min(1),
  /**
   * False for a record that adds to a page and is no reason to have one. With `alone` it
   * is a reason only while no other record opens the page, whose title then stands.
   */
  opens: z.union([z.boolean(), z.literal('alone')]).default(true),
  /**
   * Keys that the thing may have elsewhere, for sources that name it differently. They
   * count only when no page has the record's own key and exactly one page fits.
   */
  also: z.array(pageKeyInput).default([]),
  /**
   * Keys of pages that are gone because this one asks the same. Their addresses lead here.
   * A page that some record still opens stays.
   */
  replaces: z.array(pageKeyInput).default([]),
  /**
   * Measured values that show two records are about one thing, such as `period_days`. A
   * record stays off a page when both give a value and one is over 1.5 times the other.
   */
  agrees: z.record(z.string(), z.number().positive()).default({}),
});

export const claimInput = z.strictObject({
  /**
   * Names the claim within this record. Others refer to it as `{record ID}#{key}`. The
   * key `paper` means the paper that the record's own ID stands for, such as a DOI. It is
   * one claim, however many sources list it, and others refer to it as `paper:{ID}`.
   */
  key: text,
  kind: z.enum(['result', 'fidelity', 'relation']),
  title: text,
  claimed_at: sourceDate.nullable(),
  not_shown: text.nullable(),
  source_url: webUrl,
  actor_ids: z.array(text).min(1),
  /** What the actors did. A registry often names who submitted a proof, not whose result it is. */
  actor_role: z.enum(['claimant', 'formalizer', 'submitter']).default('claimant'),
  /** Set when this is another record's claim, as `{record ID}#{key}`. What follows is added to it. */
  same_as: text.nullable().default(null),
  about: z.array(claimSubject).default([]),
  /**
   * The Lean theorems that state the result, with the text after the name, up to the proof.
   * One with the name and the wording of a listed statement attaches the claim to it.
   */
  theorems: z.array(z.strictObject({ name: text, statement: text })).default([]),
});

export const evidenceInput = z.strictObject({
  key: text,
  claim_key: text,
  kind: z.enum(['paper', 'lean_proof', 'checker_log', 'computation', 'dataset', 'web_page']),
  url: webUrl,
  version_ref: text.nullable(),
  external_id: text.nullable(),
  details_json: jsonObject,
  stance: z.enum(['supports', 'attacks']),
});

export const assertionInput = z.strictObject({
  claim_key: text,
  dimension: z.enum(DIMENSION_NAMES),
  value: text,
  actor_id: text,
  method: z.enum(['reported', 'ran_checker', 'read', 'extracted_by_model', 'curated', 'derived']),
  method_detail: text.nullable(),
  evidence_key: text.nullable(),
  source_url: webUrl,
  asserted_at: sourceDate.nullable(),
  /**
   * The date is a page's, and any edit moves it. As long as `method_detail` is the
   * same, the check is the one already on record, and its first date stands.
   */
  date_moves: z.boolean().default(false),
});

/** Someone read all or part of it. What they concluded, if they said, is an assertion. */
export const reviewInput = z.strictObject({
  claim_key: text,
  reviewer_id: text,
  scope: text,
  url: webUrl,
  reviewed_at: sourceDate.nullable(),
});

/**
 * A paper that the record's own people released, for the search that looks for our problems
 * in new papers. It needs no claim here, and most of them are about nothing we list.
 */
export const paperInput = z.strictObject({
  /** Stays the same when a new edition comes out. */
  key: text,
  title: text,
  /** The authors' own words. What a reader quotes from the paper has to stand here. */
  abstract: z.string(),
  /** What it was released with, such as the title of a series. */
  part_of: text.nullable(),
  url: webUrl,
  authors: z.array(text).min(1),
  dated: z.iso.date(),
});

export const factsSchema = z
  .strictObject({
    page: pageInput.nullable().default(null),
    statements: z.array(statementInput).default([]),
    positions: z.array(positionInput).default([]),
    prizes: z.array(prizeInput).default([]),
    actors: z.array(actorInput).default([]),
    claims: z.array(claimInput).default([]),
    evidence: z.array(evidenceInput).default([]),
    assertions: z.array(assertionInput).default([]),
    reviews: z.array(reviewInput).default([]),
    refs: z.array(externalRef).default([]),
    papers: z.array(paperInput).default([]),
  })
  .superRefine((facts, context) => {
    const statements = new Set(facts.statements.map((statement) => statement.key));
    const claims = new Set(facts.claims.map((claim) => claim.key));
    const actors = new Set(facts.actors.map((actor) => actor.id));
    const evidence = new Set(facts.evidence.map((item) => `${item.claim_key} ${item.key}`));
    const problem = (message: string) => context.addIssue({ code: 'custom', message });

    for (const { statement_key } of [...facts.positions, ...facts.prizes]) {
      if (!statements.has(statement_key)) problem(`no statement has the key ${statement_key}`);
    }
    for (const { claim_key } of [...facts.evidence, ...facts.assertions, ...facts.reviews]) {
      if (!claims.has(claim_key)) problem(`no claim has the key ${claim_key}`);
    }
    const named = [
      ...facts.claims.flatMap((claim) => claim.actor_ids),
      ...facts.assertions.map((assertion) => assertion.actor_id),
      ...facts.reviews.map((review) => review.reviewer_id),
      ...facts.positions.flatMap((position) => position.said_by ?? []),
    ];
    for (const id of new Set(named)) {
      if (!actors.has(id)) problem(`no actor has the ID ${id}`);
    }
    for (const { claim_key, dimension, value, evidence_key } of facts.assertions) {
      if (!isDimensionValue(dimension, value)) problem(`${value} is not a value of ${dimension}`);
      if (evidence_key !== null && !evidence.has(`${claim_key} ${evidence_key}`)) {
        problem(`no evidence of ${claim_key} has the key ${evidence_key}`);
      }
    }
    if (facts.page?.opens && facts.statements.length !== 1) {
      problem('a record that opens a page needs exactly one statement');
    }
    for (const { tier, value } of facts.positions) {
      if (!isPositionValue(tier, value)) problem(`${value} is not a ${tier} position`);
    }
  });

export type Facts = z.output<typeof factsSchema>;
export type FactsInput = z.input<typeof factsSchema>;
export type StatementInput = z.output<typeof statementInput>;
export type PositionInput = z.output<typeof positionInput>;
export type PrizeInput = z.output<typeof prizeInput>;
export type ExternalRef = z.output<typeof externalRef>;
export type ActorInput = z.output<typeof actorInput>;
export type ReviewInput = z.output<typeof reviewInput>;
export type PageInput = z.output<typeof pageInput>;
export type ClaimInput = z.output<typeof claimInput>;
export type EvidenceInput = z.output<typeof evidenceInput>;
export type PaperInput = z.output<typeof paperInput>;
export type AssertionInput = z.output<typeof assertionInput>;
