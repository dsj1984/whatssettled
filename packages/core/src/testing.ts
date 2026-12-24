// Test data only. Nothing outside the tests imports this file.
import { deriveStatuses } from './headline.ts';
import { assertionId, positionId } from './ids.ts';
import type { Assertion, Position, Source, Statement } from './records.ts';
import { type Dataset, emptyDataset, TABLES } from './tables.ts';

export const at = '2026-12-23T05:17:00Z';
export const url = 'https://example.org/';

/** A small world: one statement, a lab with its own AI system, and people outside it. */
export class World {
  readonly data: Dataset = emptyDataset();

  constructor() {
    this.data.fields.push({
      id: 'mathematics',
      parent_id: null,
      name: 'Mathematics',
      scheme_code: null,
      openalex_id: null,
      tier: 'formal',
    });
    this.data.problems.push({
      id: 'P1',
      slug: 'a-question',
      title: 'A question',
      lifecycle: 'active',
      successor_id: null,
      featured_rank: null,
      created_at: at,
    });
    this.data.problem_fields.push({ problem_id: 'P1', field_id: 'mathematics' });
    this.data.statements.push(this.statement('S1'));
    this.version('S1.v1');
    const actors = [
      ['lab', 'organization', null],
      ['lab-ai', 'ai_system', 'lab'],
      ['outsider', 'person', null],
      ['other-ai', 'ai_system', null],
      ['journal', 'organization', null],
    ] as const;
    for (const [id, kind, operator_id] of actors) {
      this.data.actors.push({ id, name: `The ${id}`, kind, url: null, operator_id });
    }
  }

  statement(id: string): Statement {
    return {
      id,
      problem_id: 'P1',
      role: 'main',
      label: 'Main part',
      sort: 0,
      lifecycle: 'active',
      successor_id: null,
    };
  }

  version(id: string, kind: 'formal' | 'natural' = 'formal') {
    this.data.statement_versions.push({
      id,
      statement_id: 'S1',
      kind,
      language: kind === 'formal' ? 'lean4' : 'en',
      body: null,
      norm_hash: 'ab'.repeat(32),
      lean_name: null,
      context_json: {},
      translates_id: null,
      source_record_version_id: null,
      license_spdx: null,
      created_at: at,
    });
  }

  claim(
    id: string,
    {
      effect = 'proves',
      version = 'S1.v1',
      isPublic = true,
      kind = 'result' as 'result' | 'fidelity',
    } = {},
  ) {
    this.data.claims.push({
      id,
      kind,
      title: id,
      claimed_at: '2026-12-19',
      not_shown: null,
      source_url: url,
      source_record_id: null,
      supersedes_id: null,
    });
    this.data.claim_actors.push({ claim_id: id, actor_id: 'lab', role: 'claimant' });
    this.data.claim_statements.push({
      claim_id: id,
      statement_version_id: version,
      effect,
      match_rule: 'curated',
    });
    if (isPublic) {
      this.data.evidence.push({
        id: `E${this.data.evidence.length + 1}`,
        claim_id: id,
        kind: 'lean_proof',
        url,
        version_ref: null,
        external_id: null,
        details_json: {},
        stance: 'supports',
      });
    }
  }

  assert(
    claim_id: string,
    dimension: Assertion['dimension'],
    value: string,
    actor_id: string,
    { on = '2026-12-20', method = 'reported' as Assertion['method'] } = {},
  ) {
    const identity = {
      claim_id,
      statement_version_id: null,
      dimension,
      value,
      actor_id,
      source_url: url,
      asserted_at: on,
    };
    this.data.assertions.push({
      ...identity,
      id: assertionId(identity),
      method,
      method_detail: null,
      evidence_id: null,
      review_id: null,
      source_record_version_id: null,
      observed_at: at,
    });
  }

  position(
    source_id: string,
    value: string,
    {
      observed_at = at,
      copyOf = '',
      state = 'live',
      rule = 'A2',
      kind = 'registry' as Source['kind'],
      record = '',
    } = {},
  ) {
    if (!this.data.sources.some((source) => source.id === source_id)) {
      this.data.sources.push({
        id: source_id,
        name: `Registry ${source_id.toUpperCase()}`,
        home_url: url,
        license_spdx: null,
        license_note: null,
        attribution: source_id,
        kind,
        upstream_id: null,
        stale_after_h: 48,
        adapter_kind: 'git',
        mode: 'sweep',
        cadence: 'daily',
        state: state as 'live',
      });
    }
    const position: Position = {
      id: positionId({
        statement_id: 'S1',
        source_id,
        value,
        asserted_at: observed_at,
        derived_version: record,
        returns: 0,
      }),
      statement_id: 'S1',
      source_id,
      value,
      original_word: value,
      match_rule: rule,
      said_by: null,
      derived_from_position: copyOf === '' ? null : copyOf,
      source_record_version_id: null,
      source_url: `${url}${record}`,
      asserted_at: null,
      observed_at,
    };
    this.data.positions.push(position);
    return position.id;
  }

  disagreement(left_position: string, right_ref: string, closed_at: string | null = null) {
    this.data.discrepancies.push({
      id: `${left_position}-${right_ref}`,
      statement_id: 'S1',
      type: 'position_conflict',
      left_position,
      right_ref,
      first_seen: at,
      closed_at,
      rule_version: 1,
    });
  }

  get status() {
    const [status] = deriveStatuses(this.data);
    if (!status) throw new Error('No status');
    // Every derived row must be one the record store accepts.
    return TABLES.statement_status.schema.parse(status);
  }

  get headline(): [string, string] {
    return [this.status.headline_rule, this.status.headline_text];
  }
}
