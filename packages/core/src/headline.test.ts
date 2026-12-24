import { beforeEach, describe, expect, it } from 'vitest';
import { deriveStatuses } from './headline.ts';
import { assertionId, positionId } from './ids.ts';
import type { Assertion, Position, Statement } from './records.ts';
import { type Dataset, emptyDataset, TABLES } from './tables.ts';

const at = '2026-12-23T05:17:00Z';
const url = 'https://example.org/';

/** A small world: one statement, a lab with its own AI system, and people outside it. */
class World {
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
    { observed_at = at, copyOf = '', state = 'live' } = {},
  ) {
    if (!this.data.sources.some((source) => source.id === source_id)) {
      this.data.sources.push({
        id: source_id,
        name: `Registry ${source_id.toUpperCase()}`,
        home_url: url,
        license_spdx: null,
        license_note: null,
        attribution: source_id,
        kind: 'registry',
        upstream_id: null,
        stale_after_h: 48,
        adapter_kind: 'git',
        mode: 'sweep',
        state: state as 'live',
      });
    }
    const position: Position = {
      id: positionId({
        statement_id: 'S1',
        source_id,
        value,
        asserted_at: observed_at,
        derived_version: null,
        returns: 0,
      }),
      statement_id: 'S1',
      source_id,
      value,
      original_word: value,
      match_rule: 'A2',
      derived_from_position: copyOf === '' ? null : copyOf,
      source_record_version_id: null,
      source_url: url,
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

let world: World;
beforeEach(() => {
  world = new World();
});

describe('each headline rule', () => {
  it('H1: two checked claims with opposite results', () => {
    world.claim('C1');
    world.claim('C2', { effect: 'disproves' });
    world.assert('C1', 'machine_checked', 'passed', 'lab');
    world.assert('C2', 'machine_checked', 'passed', 'outsider');
    expect(world.headline).toEqual(['H1', 'Conflicting claims. Both have passed computer checks.']);
  });

  it('H1: does not call a reading a computer check', () => {
    world.claim('C1');
    world.claim('C2', { effect: 'disproves' });
    world.assert('C1', 'machine_checked', 'passed', 'lab');
    world.assert('C2', 'human_reviewed', 'no_issue_found', 'outsider');
    expect(world.headline).toEqual(['H1', 'Conflicting claims. Each has passed a check.']);
  });

  it('H2: a disputed claim', () => {
    world.claim('C1');
    world.assert('C1', 'refuted', 'disputed', 'outsider');
    expect(world.headline).toEqual(['H2', 'A proof is claimed, and the claim is disputed.']);
  });

  it('H3: accepted', () => {
    world.claim('C1', { effect: 'disproves' });
    world.assert('C1', 'community_accepted', 'accepted', 'journal');
    expect(world.headline).toEqual(['H3', 'Disproved, and accepted by The journal.']);
  });

  it('H4: checked by computer and read by a person', () => {
    world.claim('C1');
    world.assert('C1', 'machine_checked', 'passed', 'outsider');
    world.assert('C1', 'human_reviewed', 'no_issue_found', 'outsider');
    expect(world.headline).toEqual([
      'H4',
      'A proof is claimed. Computer-checked independently and read by a named expert.',
    ]);
  });

  it('H5: read by a person only', () => {
    world.claim('C1');
    world.assert('C1', 'human_reviewed', 'no_issue_found', 'outsider');
    expect(world.headline).toEqual([
      'H5',
      'A proof is claimed and has been read by a named expert.',
    ]);
  });

  it('H6: checked independently', () => {
    world.claim('C1', { effect: 'disproves' });
    world.assert('C1', 'replicated', 'passed', 'outsider');
    expect(world.headline).toEqual([
      'H6',
      'A disproof is claimed and independently computer-checked. No named expert review yet.',
    ]);
  });

  it("H7: only the authors' own check", () => {
    world.claim('C1');
    world.assert('C1', 'machine_checked', 'passed', 'lab');
    expect(world.headline).toEqual([
      'H7',
      "A proof is claimed. Only the authors' own computer check is on record.",
    ]);
  });

  it('H8: public, unchecked', () => {
    world.claim('C1', { effect: 'independent' });
    expect(world.headline).toEqual([
      'H8',
      'An independence proof is claimed. No check is on record yet.',
    ]);
  });

  it('H9: not public', () => {
    world.claim('C1', { isPublic: false });
    expect(world.headline).toEqual(['H9', 'A proof is claimed, but it is not public.']);
  });

  it('H10: only a source says so', () => {
    world.position('a', 'solved_unspecified');
    world.position('b', 'proved');
    expect(world.headline).toEqual([
      'H10',
      'Listed as settled by Registry A and Registry B. We hold no proof record.',
    ]);
  });

  it.each(['withdrawn', 'refuted'] as const)('H11: an earlier claim was %s', (value) => {
    world.claim('C1');
    world.assert('C1', value === 'withdrawn' ? 'claimed' : 'refuted', value, 'lab');
    expect(world.headline).toEqual(['H11', `Open. An earlier claim was ${value}.`]);
  });

  it('H12: partial results', () => {
    world.claim('C1', { effect: 'partial' });
    world.assert('C1', 'community_accepted', 'accepted', 'journal');
    expect(world.headline).toEqual(['H12', 'Open. Partial results are claimed.']);
  });

  it('H13: nothing', () => {
    world.position('a', 'open');
    expect(world.headline).toEqual(['H13', 'Open. We know of no claimed proof.']);
  });
});

describe('what does not count as an independent check', () => {
  beforeEach(() => world.claim('C1'));

  it("the claimant's own AI system", () => {
    world.assert('C1', 'machine_checked', 'passed', 'lab-ai');
    expect(world.status.headline_rule).toBe('H7');
  });

  it('a review by the claimant, or by an AI system filed as a person', () => {
    world.assert('C1', 'human_reviewed', 'no_issue_found', 'lab');
    world.assert('C1', 'human_reviewed', 'no_issue_found', 'other-ai');
    expect(world.status.headline_rule).toBe('H8');
  });

  it('anything a model extracted from a text', () => {
    world.assert('C1', 'machine_checked', 'passed', 'outsider', { method: 'extracted_by_model' });
    expect(world.status.headline_rule).toBe('H8');
  });

  it('a pass, when anyone reports a failure', () => {
    world.assert('C1', 'machine_checked', 'passed', 'outsider');
    world.assert('C1', 'machine_checked', 'failed', 'other-ai');
    expect(world.status.headline_rule).toBe('H8');
    expect(world.status.headline_text).toBe(
      'A proof is claimed. No passed check is on record yet. A check has reported a problem.',
    );
    const cell = world.status.vector_json.machine_checked;
    expect(cell?.value).toBe('failed');
    expect(cell?.entries.map((entry) => entry.value).sort()).toEqual(['failed', 'passed']);
  });

  it('an acceptance derived from another statement', () => {
    world.assert('C1', 'community_accepted', 'accepted', 'journal', { method: 'derived' });
    expect(world.status.headline_rule).toBe('H8');
  });
});

it('does not deny a review that reported a problem', () => {
  world.claim('C1');
  world.assert('C1', 'machine_checked', 'passed', 'outsider');
  world.assert('C1', 'human_reviewed', 'issue_found', 'outsider');
  expect(world.headline).toEqual([
    'H6',
    'A proof is claimed and independently computer-checked. A check has reported a problem.',
  ]);
});

describe('changes over time', () => {
  beforeEach(() => world.claim('C1'));

  it("uses each actor's newest value, whatever the order of the rows", () => {
    world.assert('C1', 'machine_checked', 'passed', 'outsider', { on: '2026-12-22' });
    world.assert('C1', 'machine_checked', 'failed', 'outsider', { on: '2026-12-21' });
    expect(world.status.headline_rule).toBe('H6');
  });

  it('settles a dispute only through somebody other than the claimant', () => {
    world.assert('C1', 'refuted', 'disputed', 'outsider', { on: '2026-12-20' });
    world.assert('C1', 'refuted', 'rebutted', 'lab', { on: '2026-12-21' });
    expect(world.status.headline_rule).toBe('H2');
    world.assert('C1', 'refuted', 'rebutted', 'journal', { on: '2026-12-22' });
    expect(world.status.headline_rule).toBe('H8');
  });

  it('drops a claim that a newer one supersedes', () => {
    world.claim('C2', { isPublic: false });
    const [, second] = world.data.claims;
    if (second) second.supersedes_id = 'C1';
    expect(world.status.best_claim_id).toBe('C2');
  });

  it('prefers a stronger claim, and then an undisputed one', () => {
    world.claim('C2');
    world.assert('C1', 'refuted', 'disputed', 'outsider');
    expect(world.status.best_claim_id).toBe('C2');
    world.assert('C1', 'machine_checked', 'passed', 'outsider');
    expect(world.status.best_claim_id).toBe('C1');
  });
});

describe('wordings', () => {
  it('says when the claim is about an earlier formal wording', () => {
    world.claim('C1');
    world.version('S1.v2', 'natural');
    expect(world.status.headline_text).not.toContain('earlier wording');
    world.version('S1.v3');
    expect(world.status.headline_text).toContain(
      'It is about an earlier wording of the statement.',
    );
  });

  it('ignores a proof of a wording that turned out to mean something else', () => {
    world.claim('C1');
    world.claim('C2', { kind: 'fidelity', effect: 'translates' });
    expect(world.status.best_claim_id).toBe('C1');
    world.assert('C2', 'refuted', 'refuted', 'outsider');
    expect(world.status.headline_rule).toBe('H13');
  });
});

describe('sources', () => {
  it('adds the sources that are behind, while the disagreement is open', () => {
    world.claim('C1');
    const [a, b] = [world.position('a', 'open'), world.position('b', 'open')];
    world.disagreement(a, 'C1');
    expect(world.status.headline_text).toBe(
      'A proof is claimed. No check is on record yet. 1 source still says open.',
    );
    world.disagreement(b, 'C1');
    expect(world.status.headline_text).toContain('2 sources still say open.');
    for (const row of world.data.discrepancies) row.closed_at = at;
    expect(world.status.headline_text).not.toContain('still');
  });

  it("uses a source's newest position", () => {
    world.position('a', 'open', { observed_at: '2026-12-23T05:17:00Z' });
    world.position('a', 'proved', { observed_at: '2026-12-01T05:17:00Z' });
    expect(world.status.headline_rule).toBe('H13');
  });

  it('does not take the word of a copy or of a source still in shadow', () => {
    const original = world.position('a', 'open');
    world.position('b', 'proved', { copyOf: original });
    world.position('c', 'proved', { state: 'shadow' });
    expect(world.status.headline_rule).toBe('H13');
  });
});

it('never says "solved"', () => {
  world.position('a', 'solved_unspecified');
  expect(world.status.headline_text).not.toMatch(/solved/i);
});

it('gives no status to a statement that was merged away', () => {
  world.data.statements.push({ ...world.statement('S2'), lifecycle: 'merged', successor_id: 'S1' });
  expect(deriveStatuses(world.data).map((row) => row.statement_id)).toEqual(['S1']);
});

it('refuses a tier without rules instead of borrowing the ones for proofs', () => {
  for (const field of world.data.fields) field.tier = 'empirical';
  expect(() => deriveStatuses(world.data)).toThrow('empirical');
});
