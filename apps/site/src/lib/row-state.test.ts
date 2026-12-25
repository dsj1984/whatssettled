import { describe, expect, it } from 'vitest';
import type { SiteIndex } from './dataset.ts';
import { activeProblems } from './lists.ts';
import { disagreementNote, rowState } from './row-state.ts';
import { headlineText } from './settled-answer.ts';
import { leadStatements } from './status.ts';
import { states } from './testing.ts';

type Rule = [rule: string, value?: string];

/** A problem of the fixtures whose main parts have these headlines, and what a source says. */
function withParts(rules: readonly Rule[]): [SiteIndex, (typeof states.data.problems)[number]] {
  const [problem] = activeProblems(states);
  const [statement] = problem ? leadStatements(states, problem.id) : [];
  const status = statement && states.status.get(statement.id);
  const position = states.data.positions[0];
  if (!problem || !statement || !status || !position) throw new Error('The fixtures are empty');
  const parts = rules.map((_, i) => ({ ...statement, id: `S-${i}`, role: 'main' as const }));
  const index: SiteIndex = {
    ...states,
    statementsByProblem: new Map([[problem.id, parts]]),
    status: new Map(
      rules.map(([headline_rule], i) => [
        `S-${i}`,
        {
          ...status,
          headline_rule,
          best_claim_id: null,
          headline_text: 'Settled, according to X.',
        },
      ]),
    ),
    positionsByStatement: new Map(
      rules.flatMap(([, value], i) =>
        value ? [[`S-${i}`, [{ ...position, value: value as typeof position.value }]]] : [],
      ),
    ),
    questionByProblem: new Map(),
    explanationsByProblem: new Map(),
  };
  return [index, problem];
}
const stateOf = (...rules: Rule[]) => rowState(...withParts(rules));

describe('the one status of a problem', () => {
  it('is only settled in part while a part is open', () => {
    expect(stateOf(['H13'], ['H16', 'proved'], ['H13'])).toEqual({
      icon: 'settled',
      text: 'Settled in part',
      note: '1 part proved, 2 open',
    });
    expect(stateOf(['H16', 'solved_unspecified'], ['H13']).note).toBe('1 part settled, 1 open');
  });

  it('leads with what is least certain when no part is open', () => {
    expect(stateOf(['H16'], ['H6'])).toMatchObject({
      text: 'Independently checked',
      note: '1 part settled, 1 independently checked',
    });
    expect(stateOf(['H2'], ['H8']).text).toBe('Disputed');
  });

  it('gives the word of the source, and no "no" beside a question that may ask the opposite', () => {
    const [index, problem] = withParts([['H16', 'disproved']]);
    const question = { ...states.data.questions[0], text: 'Can there be more than that?' };
    const asked = { ...index, questionByProblem: new Map([[problem.id, question]]) } as SiteIndex;
    expect(rowState(asked, problem).text).toBe('Settled: disproved');
  });

  it('says which way it was settled, and never guesses', () => {
    expect(stateOf(['H16', 'disproved']).text).toBe('Settled: disproved');
    expect(stateOf(['H16', 'solved_unspecified'])).toMatchObject({ text: 'Settled', note: null });
    expect(stateOf(['H16', 'proved'], ['H16', 'disproved'])).toMatchObject({
      text: 'Settled',
      note: 'The answer differs by part',
    });
  });
});

it('a problem page names the direction too', () => {
  const [index, problem] = withParts([['H16', 'disproved']]);
  const [statement] = leadStatements(index, problem.id);
  expect(statement && headlineText(index, statement)).toBe('Settled: disproved, according to X.');
});

it('every problem whose sources differ has a reason', () => {
  const notes = activeProblems(states).map((p) => disagreementNote(states, p));
  expect(notes).toContain('Sources disagree');
  expect(notes).toContain(null);
  expect(notes.join()).toMatch(/lists? still says? open/);
});
