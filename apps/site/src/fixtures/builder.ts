import {
  type Actor,
  assertionId,
  type Claim,
  type ClaimActor,
  type ClaimStatement,
  type Dataset,
  type Dimension,
  deriveStatuses,
  type Evidence,
  emptyDataset,
  type JsonObject,
  normalizeAlias,
  type Paper,
  type PaperProblem,
  type Position,
  positionId,
  type Run,
  type Source,
  type Statement,
  type StatementAnswer,
  type StatementFact,
  type StatementTopicInput,
  sha256Hex,
  shortHash,
  slugify,
  sourceRecordId,
  sourceRecordVersionId,
  statementTopic,
  type Tier,
} from '@whatssettled/core';

/** A valid ULID per source, because every record version names the run that read it. */
function runId(sourceId: string): string {
  return `01KD6A3Z00${shortHash(sourceId).toUpperCase()}`;
}

export type Check = [
  dimension: Dimension,
  value: string,
  actor: string,
  url: string,
  on: string | null,
];

/** What the source of repeat studies keeps about one of them. */
export interface Repeat {
  repeat: 'replicated' | 'reproduced';
  by: string;
  title: string;
  result: 'passed' | 'partial' | 'failed' | null;
  shares_authors: boolean | null;
  got?: string;
  /** That we decided the result by comparing numbers. The site then says so. */
  isOurs?: boolean;
  /** What the publisher said about the study itself. */
  notice?: { value: string; on: string; url: string };
}

interface ClaimInput {
  id: string;
  title: string;
  /** Null when the source names nobody. */
  by: string | null;
  /** Defaults to claimant. */
  role?: ClaimActor['role'];
  /** The registry that reports the claim, when the party does not speak for itself. */
  reportedBy?: string;
  on: string | null;
  url: string;
  about: { statement: string; effect: ClaimStatement['effect'] }[];
  evidence?: (Pick<Evidence, 'kind' | 'url'> & { repeat?: Repeat })[];
  axioms?: string[];
  notShown?: string;
  checks?: Check[];
}

interface PositionInput {
  statement: string;
  source: string;
  value: string;
  word: string;
  url: string;
  /** An actor, when the source passes on what somebody else says. */
  saidBy?: string;
  on?: string;
  copies?: Position;
  version?: string;
  /** The source asked for a page, and this is what it says there. */
  ownPage?: boolean;
  /** What the source's record holds, where a page reads it. */
  fields?: JsonObject;
}

interface StatementInput {
  id: string;
  label: string;
  role?: Statement['role'];
  lean?: { name: string; file: string; body: string; words?: string };
  /** A finding has words and nothing formal. Null when we may not copy them. */
  finding?: string | null;
  facts?: StatementFact[];
  /** For a page about a whole topic. */
  topic?: StatementTopicInput;
  /** For the page of a disease. */
  answers?: StatementAnswer[];
}

/** Writes valid rows for every table from short descriptions. */
export class DatasetBuilder {
  readonly data: Dataset = emptyDataset();
  readonly #observedAt: string;
  #evidence = 0;

  constructor(observedAt: string) {
    this.#observedAt = observedAt;
  }

  /** Headlines come from the real rules, so the examples cannot drift from them. */
  build(): Dataset {
    return { ...this.data, statement_status: deriveStatuses(this.data) };
  }

  source(row: Pick<Source, 'id' | 'name' | 'home_url' | 'kind'> & Partial<Source>): void {
    this.data.sources.push({
      license_spdx: null,
      license_note: null,
      attribution: row.name,
      upstream_id: null,
      stale_after_h: 48,
      adapter_kind: 'none',
      mode: 'sweep',
      cadence: 'daily',
      state: 'live',
      ...row,
    });
    this.run(row.id, 'ok');
  }

  /** A check of a source. The first one of each source comes with the source. */
  run(source_id: string, outcome: Run['outcome']): void {
    const earlier = this.data.runs.filter((run) => run.source_id === source_id).length;
    const at = new Date(Date.parse(this.#observedAt) + earlier * 60_000).toISOString();
    this.data.runs.push({
      id: runId(`${source_id}${earlier || ''}`),
      source_id,
      started_at: at,
      finished_at: at,
      outcome,
      upstream_version: null,
      parser_version: 'by-hand',
      counts_json: {},
      error: null,
    });
  }

  actor(id: string, name: string, kind: Actor['kind'], url: string | null = null): void {
    this.data.actors.push({ id, name, kind, url, operator_id: null });
  }

  field(
    id: string,
    name: string,
    code: string | null,
    parent: string | null,
    tier: Tier = 'formal',
    openalex: string | null = null,
  ): void {
    this.data.fields.push({
      id,
      parent_id: parent,
      name,
      scheme_code: code,
      openalex_id: openalex,
      tier,
    });
  }

  problem(input: {
    id: string;
    title: string;
    fields: string[];
    featured?: number;
    aliases?: [alias: string, kind: Dataset['aliases'][number]['kind']][];
    mergedInto?: string;
    statements: StatementInput[];
  }): void {
    this.data.problems.push({
      id: input.id,
      slug: slugify(input.title),
      title: input.title,
      lifecycle: input.mergedInto ? 'merged' : 'active',
      successor_id: input.mergedInto ?? null,
      featured_rank: input.featured ?? null,
      created_at: this.#observedAt,
    });
    for (const field_id of input.fields) {
      this.data.problem_fields.push({ problem_id: input.id, field_id });
    }
    for (const [alias, kind] of input.aliases ?? []) {
      this.data.aliases.push({ problem_id: input.id, alias, norm: normalizeAlias(alias), kind });
    }
    input.statements.forEach((s, sort) => {
      this.#statement(input.id, s, sort);
    });
  }

  #statement(problemId: string, s: StatementInput, sort: number): void {
    this.data.statements.push({
      id: s.id,
      problem_id: problemId,
      role: s.role ?? 'main',
      label: s.label,
      sort,
      lifecycle: 'active',
      successor_id: null,
    });
    const formalId = `${s.id}.v1`;
    this.data.statement_versions.push({
      id: formalId,
      statement_id: s.id,
      kind: s.finding !== undefined ? 'natural' : 'formal',
      language: s.finding !== undefined ? 'en' : 'lean4',
      body: s.finding ?? s.lean?.body ?? null,
      norm_hash: sha256Hex(s.finding ?? s.lean?.body ?? s.id),
      lean_name: s.lean?.name ?? null,
      context_json: s.lean
        ? { url: s.lean.file }
        : {
            ...(s.facts ? { facts: s.facts } : {}),
            ...(s.answers ? { answers: s.answers } : {}),
            ...(s.topic ? { topic: statementTopic.parse(s.topic) } : {}),
          },
      translates_id: null,
      source_record_version_id: null,
      license_spdx: s.lean ? 'Apache-2.0' : null,
      created_at: this.#observedAt,
    });
    if (s.lean) {
      this.data.aliases.push({
        problem_id: problemId,
        alias: s.lean.name,
        norm: normalizeAlias(s.lean.name),
        kind: 'lean_name',
      });
    }
    if (s.lean?.words) {
      this.data.statement_versions.push({
        id: `${s.id}.v2`,
        statement_id: s.id,
        kind: 'natural',
        language: 'en',
        body: s.lean.words,
        norm_hash: sha256Hex(s.lean.words),
        lean_name: null,
        context_json: {},
        translates_id: formalId,
        source_record_version_id: null,
        license_spdx: 'CC-BY-4.0',
        created_at: this.#observedAt,
      });
    }
  }

  claim(input: ClaimInput): Claim {
    const row: Claim = {
      id: input.id,
      kind: 'result',
      title: input.title,
      claimed_at: input.on,
      not_shown: input.notShown ?? null,
      source_url: input.url,
      source_record_id: null,
      supersedes_id: null,
    };
    this.data.claims.push(row);
    if (input.by) {
      const role = input.role ?? 'claimant';
      this.data.claim_actors.push({ claim_id: input.id, actor_id: input.by, role });
    }
    for (const { statement, effect } of input.about) {
      this.data.claim_statements.push({
        claim_id: input.id,
        statement_version_id: `${statement}.v1`,
        effect,
        match_rule: 'curated',
      });
    }
    for (const e of input.evidence ?? []) {
      this.#evidence += 1;
      this.data.evidence.push({
        id: `E${this.#evidence}`,
        claim_id: input.id,
        kind: e.kind,
        url: e.url,
        version_ref: null,
        external_id: null,
        details_json: e.repeat
          ? { ...e.repeat }
          : input.axioms && e.kind === 'checker_log'
            ? { axioms: input.axioms }
            : {},
        stance: 'supports',
      });
    }
    const speaker = input.reportedBy ?? input.by;
    if (!speaker) throw new Error(`Nobody reports ${input.id}`);
    this.#check(input.id, ['claimed', 'asserted', speaker, input.url, input.on]);
    for (const check of input.checks ?? []) this.#check(input.id, check);
    for (const { url, repeat } of input.evidence ?? []) {
      if (!repeat || repeat.result === null || repeat.notice?.value === 'retracted') continue;
      const evidence = this.data.evidence.find((row) => row.url === url);
      const actor = slugify(repeat.by);
      this.actor(actor, repeat.by, 'team');
      const check: Check = [repeat.repeat, repeat.result, actor, url, '2021'];
      this.#check(input.id, check, evidence?.id, repeat.isOurs ? 'derived' : 'curated');
    }
    return row;
  }

  #check(
    claimId: string,
    [dimension, value, actor, url, on]: Check,
    evidence_id: string | null = null,
    method: 'curated' | 'derived' = 'curated',
  ): void {
    const identity = {
      claim_id: claimId,
      statement_version_id: null,
      dimension,
      value,
      actor_id: actor,
      source_url: url,
      asserted_at: on,
    };
    this.data.assertions.push({
      id: assertionId(identity),
      ...identity,
      method,
      method_detail: null,
      evidence_id,
      review_id: null,
      source_record_version_id: null,
      observed_at: this.#observedAt,
    });
  }

  /** An entry of a list that has no page here. */
  record(source_id: string, native_id: string, url: string, fields_json: JsonObject): void {
    const id = sourceRecordId(source_id, native_id);
    const content_hash = sha256Hex(JSON.stringify(fields_json));
    this.data.source_records.push({
      id,
      source_id,
      native_id,
      url,
      first_seen: this.#observedAt,
      last_seen: this.#observedAt,
      gone_at: null,
    });
    this.data.source_record_versions.push({
      id: sourceRecordVersionId(id, content_hash),
      source_record_id: id,
      content_hash,
      snapshot_sha256: null,
      run_id: runId(source_id),
      title: null,
      fields_json,
      derived_from: null,
      derived_version: null,
      observed_at: this.#observedAt,
    });
  }

  position(input: PositionInput): Position {
    // One record for each statement, as every adapter does.
    const nativeId = `${new URL(input.url).pathname}#${input.statement}`;
    const recordId = sourceRecordId(input.source, nativeId);
    const contentHash = sha256Hex(`${input.statement}|${input.value}|${input.url}`);
    const recordVersionId = sourceRecordVersionId(recordId, contentHash);
    if (!this.data.source_records.some((r) => r.id === recordId)) {
      this.data.source_records.push({
        id: recordId,
        source_id: input.source,
        native_id: nativeId,
        url: input.url,
        first_seen: this.#observedAt,
        last_seen: this.#observedAt,
        gone_at: null,
      });
    }
    this.data.source_record_versions.push({
      id: recordVersionId,
      source_record_id: recordId,
      content_hash: contentHash,
      snapshot_sha256: null,
      run_id: runId(input.source),
      title: null,
      fields_json: input.fields ?? {},
      derived_from: null,
      derived_version: input.version ?? null,
      observed_at: this.#observedAt,
    });
    const row: Position = {
      id: positionId({
        statement_id: input.statement,
        source_id: input.source,
        value: input.value,
        asserted_at: null,
        // Two records of one statement in one source need different IDs.
        derived_version: `${input.version ?? ''}${input.url}`,
        returns: 0,
      }),
      statement_id: input.statement,
      source_id: input.source,
      value: input.value,
      original_word: input.word,
      match_rule: input.ownPage ? 'A9' : input.copies ? 'A2' : 'curated',
      said_by: input.saidBy ?? null,
      derived_from_position: input.copies?.id ?? null,
      source_record_version_id: recordVersionId,
      source_url: input.url,
      asserted_at: input.on ?? null,
      observed_at: this.#observedAt,
    };
    this.data.positions.push(row);
    return row;
  }

  disagreement(
    type: Dataset['discrepancies'][number]['type'],
    statement: string,
    left: Position | null,
    right: Position | Claim,
    since: string,
  ): void {
    this.data.discrepancies.push({
      id: sha256Hex(`${type}|${statement}|${left?.id}|${right.id}`).slice(0, 16),
      statement_id: statement,
      type,
      left_position: left?.id ?? null,
      right_ref: right.id,
      first_seen: `${since}T00:00:00Z`,
      closed_at: null,
      rule_version: 1,
    });
  }

  paper(
    number: string,
    title: string,
    link: Pick<PaperProblem, 'problem_id'> & Partial<PaperProblem>,
    more: Partial<Paper> = {},
  ): void {
    const id = `arxiv:${number}`;
    this.data.papers.push({
      id,
      source_id: 'arxiv',
      kind: 'paper',
      title,
      authors_json: ['Ada Example', 'Ben Example'],
      url: `https://arxiv.org/abs/${number}`,
      version_date: '2026-12-20',
      withdrawn: false,
      found_at: this.#observedAt,
      ...more,
    });
    const read = link.says ? { read_by: 'example-model', read_at: this.#observedAt } : null;
    this.data.paper_problems.push({
      paper_id: id,
      match_rule: 'name',
      says: null,
      conditional: false,
      statement_ids_json: [],
      quote: null,
      read_by: null,
      read_at: null,
      ...read,
      ...link,
    });
  }

  change(statement: string, on: string, text: string, url: string): void {
    this.data.changes.push({
      id: `change-${this.data.changes.length + 1}`,
      statement_id: statement,
      at: `${on}T00:00:00Z`,
      kind: 'assertion',
      before_text: null,
      // Real rows hold a headline, which is a full sentence.
      after_text: `${text}.`,
      source_url: url,
    });
  }
}
