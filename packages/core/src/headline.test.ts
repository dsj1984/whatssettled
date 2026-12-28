import { beforeEach, describe, expect, it } from 'vitest';
import { deriveStatuses } from './headline.ts';
import { at, World } from './testing.ts';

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

  it('H16: sources say so, and none differs', () => {
    world.position('a', 'solved_unspecified');
    world.position('b', 'proved');
    expect(world.headline).toEqual(['H16', 'Settled, according to Registry A and Registry B.']);
  });

  it('H16: a proof on record says more, because a list can be quick to count it', () => {
    world.position('a', 'proved');
    world.claim('C1');
    expect(world.headline[0]).toBe('H8');
  });

  it('H10: another source still says open', () => {
    const a = world.position('a', 'proved');
    const b = world.position('b', 'open');
    world.disagreement(a, b);
    expect(world.headline).toEqual([
      'H10',
      'Listed as settled by Registry A. We hold no proof record. 1 source still says open.',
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

  it('H14: a claim that only a source tells us about', () => {
    world.position('a', 'claimed');
    world.position('b', 'open');
    const text = 'Open. Registry A notes a claim. We hold no record of it.';
    expect(world.headline).toEqual(['H14', text]);
  });

  it('H14: does not say "open" when no source lists it as open today', () => {
    world.position('a', 'claimed');
    const text = 'Registry A notes a claim. We hold no record of it.';
    expect(world.headline).toEqual(['H14', text]);
  });

  it('H19: a paper that names the problem was not read yet', () => {
    world.data.papers.push({
      id: 'a:1',
      source_id: 'a',
      kind: 'paper',
      title: 'On this question',
      authors_json: ['A. Author'],
      url: 'https://example.org/paper',
      version_date: '2026-12-20',
      withdrawn: false,
      found_at: at,
    });
    world.data.paper_problems.push({
      paper_id: 'a:1',
      problem_id: 'P1',
      match_rule: 'name',
      says: null,
      conditional: false,
      statement_ids_json: [],
      quote: null,
      read_by: null,
      read_at: null,
    });
    const text = 'Open. A paper names this problem, and we have not read it yet.';
    expect(world.headline).toEqual(['H19', text]);
    for (const paper of world.data.papers) paper.withdrawn = true;
    expect(world.headline[0]).toBe('H13');
  });

  it('H12: a claim that its source calls partial counts before a reading of its older papers', () => {
    world.claim('C1', { effect: 'partial' });
    for (const claim of world.data.claims) claim.source_record_id = 'lab:1';
    const paper = {
      id: 'lab:p',
      source_id: 'lab',
      kind: 'paper' as const,
      title: 'A paper',
      authors_json: [],
      url: 'https://example.org/another-paper',
      version_date: '2026-12-19',
      withdrawn: false,
      found_at: at,
    };
    world.data.papers.push(paper);
    world.data.paper_problems.push({
      paper_id: paper.id,
      problem_id: 'P1',
      match_rule: 'name',
      says: 'settles',
      conditional: false,
      statement_ids_json: ['S1'],
      quote: 'We prove it',
      read_by: 'a-model',
      read_at: at,
    });
    expect(world.headline[0]).toBe('H12');
    // A later paper can go further than the claim did.
    paper.version_date = '2026-12-20';
    expect(world.headline[0]).toBe('H15');
  });

  it('H17: open only in the words of whoever asked', () => {
    world.position('a', 'stated_open');
    expect(world.headline).toEqual([
      'H17',
      'Listed as open by Registry A. We have not checked whether it still is.',
    ]);
  });

  it('H13: a source that keeps track counts for more', () => {
    world.position('a', 'stated_open');
    world.position('b', 'open');
    expect(world.headline[0]).toBe('H13');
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

it('refuses a statement without a field instead of borrowing the rules for proofs', () => {
  world.data.problem_fields.length = 0;
  expect(() => deriveStatuses(world.data)).toThrow('no field');
});

it('uses the rules of the tier', () => {
  for (const field of world.data.fields) field.tier = 'security';
  expect(deriveStatuses(world.data)[0]?.headline_rule).toBe('K8');
});
