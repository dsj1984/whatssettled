import { beforeEach, describe, expect, it } from 'vitest';
import { deriveDiscrepancies } from './discrepancy.ts';
import { TABLES } from './tables.ts';
import { World } from './testing.ts';

const FIRST = '2027-01-01T00:00:00.000Z';
const SECOND = '2027-01-02T00:00:00.000Z';

let world: World;
beforeEach(() => {
  world = new World();
});

/** Runs the rules and keeps the result, as the pipeline does. */
function run(now = FIRST) {
  const rows = deriveDiscrepancies(world.data, now);
  for (const row of rows) TABLES.discrepancies.schema.parse(row);
  world.data.discrepancies.splice(0, Number.POSITIVE_INFINITY, ...rows);
  return rows;
}
const types = () => run().map((row) => row.type);

describe('two sources', () => {
  it.each([
    ['open', 'proved', ['position_conflict']],
    ['open', 'solved_unspecified', ['position_conflict']],
    ['open', 'independent', ['position_conflict']],
    ['proved', 'disproved', ['position_conflict']],
    ['claimed', 'proved', ['review_pending']],
    ['open', 'open', []],
    ['open', 'claimed', []],
    ['proved', 'solved_unspecified', []],
    ['open', 'prize_undecided', []],
  ])('one says %s and the other %s', (a, b, expected) => {
    world.position('a', a);
    world.position('b', b);
    expect(types()).toEqual(expected);
  });

  it('puts the source that says open first', () => {
    world.position('a', 'proved');
    const open = world.position('b', 'open');
    expect(run()[0]?.left_position).toBe(open);
  });

  it('does not read proved against disproved when only the number matches', () => {
    world.position('a', 'proved');
    world.position('b', 'disproved', { rule: 'A4' });
    expect(types()).toEqual([]);
  });

  it('compares what each says now, and leaves out sources that are not published', () => {
    world.position('a', 'open', { observed_at: '2026-12-01T00:00:00Z' });
    world.position('a', 'proved');
    world.position('b', 'proved');
    world.position('c', 'open', { state: 'shadow' });
    expect(types()).toEqual([]);
  });
});

it('reports one source that lists a statement twice', () => {
  world.position('a', 'open', { record: 'one' });
  world.position('a', 'proved', { record: 'two' });
  expect(types()).toEqual(['internal_conflict']);
});

describe('a copy', () => {
  it('is stale when it differs from its upstream, and is not compared with others', () => {
    const upstream = world.position('a', 'proved');
    const copy = world.position('b', 'open', { copyOf: upstream });
    world.position('c', 'proved');
    expect(run()).toMatchObject([{ type: 'stale_copy', left_position: copy, right_ref: upstream }]);
  });

  it('is fine while it agrees', () => {
    const upstream = world.position('a', 'open');
    world.position('b', 'open', { copyOf: upstream });
    expect(types()).toEqual([]);
  });
});

describe('claims', () => {
  const check = () => world.assert('C1', 'machine_checked', 'passed', 'outsider');

  it('are ahead of a source once someone else has checked the proof', () => {
    world.position('a', 'open');
    world.claim('C1');
    expect(types()).toEqual([]);
    check();
    expect(types()).toEqual(['evidence_ahead']);
  });

  it('put a source behind once, however many checked proofs there are', () => {
    world.position('a', 'open');
    world.claim('C1');
    world.claim('C2');
    check();
    world.assert('C2', 'machine_checked', 'passed', 'outsider');
    expect(types()).toEqual(['evidence_ahead']);
  });

  it('are a matter of timetable for a prize body', () => {
    world.position('a', 'prize_undecided', { kind: 'prize_body' });
    world.claim('C1');
    check();
    expect(types()).toEqual(['prize_lag']);
  });

  it('are reported when disputed', () => {
    world.claim('C1');
    world.assert('C1', 'refuted', 'disputed', 'outsider');
    expect(types()).toEqual(['claim_disputed']);
  });
});

describe('from run to run', () => {
  it('keeps the first date and the ID while the disagreement lasts', () => {
    world.position('a', 'open');
    world.position('b', 'proved');
    const [before] = run(FIRST);
    world.position('b', 'disproved', { observed_at: '2027-01-02T00:00:00Z' });
    const [after, ...rest] = run(SECOND);
    expect(rest).toEqual([]);
    expect(after).toMatchObject({ id: before?.id, first_seen: FIRST, closed_at: null });
    expect(after?.right_ref).not.toBe(before?.right_ref);
  });

  it('closes one that is over, keeps it, and dates a return anew', () => {
    world.position('a', 'open');
    world.position('b', 'proved');
    run(FIRST);
    world.position('a', 'proved', { observed_at: '2027-01-02T00:00:00Z' });
    expect(run(SECOND)).toMatchObject([{ first_seen: FIRST, closed_at: SECOND }]);
    const THIRD = '2027-01-03T00:00:00.000Z';
    expect(run(THIRD)).toMatchObject([{ closed_at: SECOND }]);
    world.position('a', 'open', { observed_at: '2027-01-03T00:00:00Z', record: 'x' });
    world.data.positions.splice(0, 1);
    world.data.positions.splice(1, 1);
    expect(run(THIRD).find((row) => row.closed_at === null)?.first_seen).toBe(THIRD);
  });

  it('says nothing about a retired statement', () => {
    world.position('a', 'open');
    world.position('b', 'proved');
    const [statement] = world.data.statements;
    if (statement) world.data.statements[0] = { ...statement, lifecycle: 'removed' };
    expect(types()).toEqual([]);
  });
});
