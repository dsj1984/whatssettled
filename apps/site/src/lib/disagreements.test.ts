import { describe, expect, it } from 'vitest';
import { byProblem, foldStaleCopies, listDisagreements } from './disagreements.ts';
import { lookalikes } from './not-disagreements.ts';
import { pageOf, states } from './testing.ts';
import { richToText } from './text.ts';

const all = listDisagreements(states);
const find = (problemId: string, type: string) =>
  all.find((d) => d.problemId === problemId && d.type.id === type);

describe('the disagreement list', () => {
  it('puts featured problems first, then the more important reasons', () => {
    expect(all.slice(0, 7).map((d) => d.type.id)).toEqual([
      'evidence_ahead',
      'evidence_ahead',
      'evidence_ahead',
      'variant_mismatch',
      'claim_disputed',
      'prize_lag',
      'stale_copy',
    ]);
    expect(all[7]).toMatchObject({
      type: { id: 'position_conflict' },
      left: [{ text: 'Example list one' }, ' says ', { text: 'confirmed' }, '.'],
      right: [{ text: 'Example sky group' }, ' says ', { text: 'refuted' }, '.'],
    });
    expect(all[8]?.type.id).toBe('position_conflict');
    expect(all[9]?.type.id).toBe('review_pending');
    expect(all.slice(10, 12).map((d) => d.problemId)).toEqual(['P921', 'P921']);
    expect(all[12]?.problemId).toMatch(/^P10/);
  });

  it('names the original and its copy as one side', () => {
    const bsd = find('P7', 'evidence_ahead');
    expect(richToText(bsd?.left ?? [])).toBe(
      'Formal Conjectures and Left to Solve, which copies it, say open.',
    );
    expect(bsd?.kind).toContain('two registries');
    expect(bsd?.sourceIds).toEqual(['formal-conjectures', 'left-to-solve']);
  });

  it('counts two sources against a third as one disagreement', () => {
    const same = all.filter((d) => d.problemId === 'P920');
    expect(same).toHaveLength(1);
    expect(richToText(same[0]?.left ?? [])).toBe(
      'Example Registry and Formal Conjectures say open.',
    );
    expect(richToText(same[0]?.right ?? [])).toBe('Left to Solve says solved.');
    expect(same[0]?.seen).toMatch(/^2026-12-03/);
    expect(same[0]?.sourceIds).toHaveLength(3);
    expect(pageOf('P920').differ).toHaveLength(1);
  });

  it('counts registries that miss the same proof as one gap', () => {
    const [main, variant, ...rest] = all.filter((d) => d.problemId === 'P921');
    expect(rest).toEqual([]);
    expect(main?.kind).toContain('two registries');
    expect(main?.statementLabel).toBeNull();
    expect(richToText(main?.left ?? [])).toBe(
      'Formal Conjectures says open. Left to Solve says open, with a claim noted.',
    );
    expect(variant?.statementLabel).toBe('Variant: larger numbers');
    const [note, other] = pageOf('P921').differ;
    expect(note?.title).toBe('Two registries still list this as open');
    expect(other?.title).toBe('Two registries still list this as open, variant: larger numbers');
    expect(richToText(note?.paragraphs[0] ?? [])).toBe(
      'Formal Conjectures says “research open”. Left to Solve says “open, claimed”. ' +
        'A checked proof is on record that neither reflects yet.',
    );
  });

  it('says that a claim is about another version', () => {
    const mismatch = find('P5', 'variant_mismatch');
    expect(richToText(mismatch?.right ?? [])).toMatch(
      /^The claim is about a different version: Breakdown, with an outside force\./,
    );
  });

  it('dates a stale copy by the version it came from', () => {
    expect(richToText(find('P8', 'stale_copy')?.left ?? [])).toBe(
      'Left to Solve says open. It copied Formal Conjectures at version 9097e2f.',
    );
  });

  it('keeps "open" in view when a source has a proof it has not accepted', () => {
    const pending = find('P905', 'review_pending');
    expect(richToText(pending?.left ?? [])).toMatch(/ says open, with a claim noted\.$/);
    expect(richToText(pending?.right ?? [])).toBe('Formal Conjectures says proved.');
  });

  it('folds a large batch of stale copies and leaves the rest', () => {
    const { shown, groups } = foldStaleCopies(states, all);
    expect(groups).toEqual([{ sourceId: 'left-to-solve', sourceName: 'Left to Solve', count: 56 }]);
    expect(shown.length + 56).toBe(all.length);
    expect(foldStaleCopies(states, all.slice(0, 7)).groups).toEqual([]);
  });
});

it('drops a hand-written lookalike once the data stops supporting it', () => {
  expect(lookalikes(states)).toHaveLength(2);
  const id = states.data.statement_versions.find((v) => v.lean_name?.endsWith('strongBSD'));
  const status = new Map(states.status);
  const old = status.get(id?.statement_id ?? '');
  if (!old) throw new Error('The sample lost its strong BSD statement');
  status.set(old.statement_id, { ...old, headline_rule: 'H6' });
  expect(lookalikes({ ...states, status })).toHaveLength(1);
});

describe('the list by problem', () => {
  const list = byProblem(states, all);

  it('has each problem once, with all its reasons', () => {
    expect(new Set(list.map((entry) => entry.id)).size).toBe(list.length);
    expect(list.flatMap((entry) => entry.reasons)).toHaveLength(all.length);
    expect(list.some((entry) => entry.reasons.length > 1)).toBe(true);
  });

  it('lets fields take turns after the featured problems', () => {
    const [first, second] = [...new Set(all.map((d) => d.problemId))].filter(
      (id) => states.problems.get(id)?.featured_rank === null,
    );
    const other = all.find((d) => ![first, second].includes(d.problemId));
    if (!first || !second || !other) throw new Error('The fixtures have too few');
    const problem = states.problems.get(other.problemId);
    if (!problem) throw new Error('The problem is missing');
    const field = (field_id: string, problem_id: string) => ({ problem_id, field_id });
    const index = {
      ...states,
      problems: new Map(states.problems).set(problem.id, { ...problem, featured_rank: null }),
      fieldsByProblem: new Map([
        [first, [field('a', first)]],
        [second, [field('a/b', second)]],
        [problem.id, [field('c', problem.id)]],
      ]),
    };
    const rows = [first, second, problem.id].flatMap((id) => all.filter((d) => d.problemId === id));
    expect(byProblem(index, rows).map((entry) => entry.id)).toEqual([first, problem.id, second]);
  });
});
