import { describe, expect, it } from 'vitest';
import { authorsOf, buildFinding } from './finding.ts';
import { buildRow } from './lists.ts';
import { states } from './testing.ts';

function finding(name: string) {
  const problem = states.data.problems.find((row) => row.title === `Example: a finding ${name}`);
  const found = problem && buildFinding(states, problem);
  if (!found) throw new Error(`No finding ${name}`);
  return { problem, ...found };
}

describe('the page of a finding', () => {
  it('names the paper and lists what each repeat found', () => {
    const { paper, headline, status, repeats, basis } = finding('with repeats that differ');
    expect(paper).toMatchObject({ by: 'Example et al. (2001)' });
    expect(headline).toBe('Repeat studies of this paper had different results.');
    expect(status).toBe('mixed-results');
    expect(basis).toBe('The results are those that the source gives.');
    expect(repeats).toMatchObject([
      { by: 'Ito (2021)', data: 'New data', result: 'Found it again', mark: 'other' },
      { by: 'Roy (2021)', data: 'New data', result: 'Did not find it', mark: 'problem' },
    ]);
  });

  it('marks a repeat by the authors of the paper as their own', () => {
    const { repeats } = finding('repeated by its own authors');
    expect(repeats).toMatchObject([{ mark: 'claimant', sameAuthors: 'Yes' }]);
  });

  it('shows a repeat that settled nothing, and what is not known about it', () => {
    const { repeats, headline } = finding('without a clear result');
    expect(repeats).toMatchObject([
      { mark: 'none', result: 'No clear result', sameAuthors: 'Not known' },
    ]);
    expect(headline).toBe('Reported. We know of no outside check.');
  });

  it('says that a repeat study was retracted, and does not count it', () => {
    const { repeats, headline } = finding('whose repeat was retracted');
    expect(repeats).toMatchObject([
      {
        mark: 'none',
        result: 'Did not find it',
        notice: { text: 'The paper was retracted, on Mar 4, 2024. We do not count it.' },
      },
    ]);
    expect(headline).toBe('Reported. We know of no outside check.');
  });

  it('links to the notice of a retraction', () => {
    expect(finding('taken back by its publisher').notice).toEqual({
      text: 'The paper was retracted, on May 1, 2022.',
      url: 'https://example.org/notice',
    });
  });

  it('says in a list who reported it, and not that it has another name', () => {
    const { problem } = finding('that was found again');
    expect(buildRow(states, problem)).toMatchObject({
      by: 'Example et al. (2003)',
      alsoCalled: [],
    });
  });
});

describe('the page of a computed result', () => {
  it('says what the check measured, in words that are not about studies of people', () => {
    const problem = states.data.problems.find((row) => row.id === 'P962');
    const result = problem && buildFinding(states, problem);
    expect(result).toMatchObject({
      status: 'not-found-again',
      headline: 'Reported, but an outside check did not get the same result.',
      words: { heading: 'Who checked it' },
      basis: 'We compared the two numbers ourselves, and allowed for chance.',
      repeats: [
        {
          result: 'Got another result',
          data: 'The same code, test or steps',
          got: 'Scored 61.2%. Reported: 70.3%.',
          mark: 'problem',
        },
      ],
    });
  });
});

it('a question of mathematics has no such page and nobody who reported it', () => {
  const problem = states.data.problems.find((row) => row.id === 'P900');
  expect(problem && [buildFinding(states, problem), authorsOf(states, problem)]).toEqual([
    null,
    null,
  ]);
});
