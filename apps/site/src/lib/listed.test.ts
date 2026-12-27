import { describe, expect, it } from 'vitest';
import { buildListed } from './listed.ts';
import { buildRow, catalogEntries } from './lists.ts';
import { buildProblemPage } from './problem-page.ts';
import { states } from './testing.ts';

function problemOf(id: string) {
  const problem = states.data.problems.find((row) => row.id === id);
  if (!problem) throw new Error(`${id} is missing`);
  return problem;
}

describe('a page that rests on lists', () => {
  it('names who says what, and the list that passes it on', () => {
    expect(buildListed(states, problemOf('P1200'))).toMatchObject({
      status: 'disputed-in-lists',
      headline:
        'Sources disagree. Example list one says “Confirmed planet”, and Example sky group says “False positive”.',
      lines: [
        { who: 'Example list one', through: null, says: 'Confirmed', word: 'Confirmed planet' },
        {
          who: 'Example sky group',
          through: 'Example list two',
          says: 'Refuted',
          word: 'False positive',
          mark: 'problem',
          when: 'May 6, 2024',
        },
      ],
      facts: [{ name: 'Days in its year', value: '9.64' }, { name: 'First paper' }],
    });
  });

  it('quotes a source only where it says exactly that', () => {
    const problem = problemOf('P1201');
    const [statement] = states.statementsByProblem.get(problem.id) ?? [];
    const id = statement?.id ?? '';
    const [position] = states.positionsByStatement.get(id) ?? [];
    if (!position) throw new Error('P1201 has no position');
    const withSources = (...sources: string[]) => {
      const said = sources.map((source_id) => ({ ...position, id: source_id, source_id }));
      const source = states.sources.get(position.source_id);
      if (!source) throw new Error('The source is missing');
      return buildListed(
        {
          ...states,
          sources: new Map([...states.sources, ...sources.map((name) => [name, source] as const)]),
          positionsByStatement: new Map(states.positionsByStatement).set(id, said),
        },
        problem,
      );
    };
    expect(withSources('list-one')).toMatchObject({
      reading: { words: 'In its words', isQuote: true },
      lines: [{ isQuote: true }],
    });
    expect(withSources('itis')).toMatchObject({
      reading: { words: 'In detail', isQuote: false },
      lines: [{ isQuote: false }],
    });
    expect(withSources('list-one', 'itis')).toMatchObject({
      reading: { words: 'In detail', isQuote: true },
      lines: [{ isQuote: true }, { isQuote: false }],
    });
  });

  it('has no second box about the disagreement, and still counts as one', () => {
    const page = buildProblemPage(states, problemOf('P1200'));
    expect(page).toMatchObject({ finding: null, differ: [] });
    expect(buildRow(states, problemOf('P1200'))).toMatchObject({
      by: null,
      disagreement: 'Sources disagree',
    });
  });

  it('lists what belongs to a topic, and finds it by the names in it', () => {
    const problem = problemOf('P1400');
    expect(buildListed(states, problem)).toMatchObject({
      status: 'partly-settled',
      headline: 'Settled in part, according to Example list one.',
      topic: { title: 'Names in doubt', lists: [{ entries: [{ at: '1' }, {}] }, {}] },
      reading: { anchor: 'topics' },
    });
    const entry = catalogEntries(states, []).find(({ row }) => row.id === problem.id);
    expect(entry?.names).toEqual(expect.arrayContaining(['Exemplum primum', 'Exemplum tertium']));
  });

  it('answers the questions about a disease, with the words of the source', () => {
    expect(buildListed(states, problemOf('P1413'))).toMatchObject({
      status: 'no-cure-yet',
      headline: 'No cure yet, according to Example health agency.',
      answers: [{ kind: 'yes' }, {}, {}, { quote: 'There is no cure.' }],
      reading: { anchor: 'diseases' },
    });
  });

  it('gives the wording of a question, or says that we may not copy it', () => {
    expect(buildListed(states, problemOf('P1240'))).toMatchObject({
      isQuestion: true,
      headline: 'Example list one notes a claim. We hold no record of it.',
      says: { text: expect.stringContaining('\\begin{equation}') },
      lines: [{ says: 'Open, with a claim noted', word: 'Claimed solved' }],
    });
    expect(buildListed(states, problemOf('P1241'))).toMatchObject({
      isQuestion: true,
      headline: 'Listed as open by Example list one. We have not checked whether it still is.',
      says: { text: null },
    });
  });

  it('tells a source that gives dates from one that argues for another view', () => {
    const page = (name: string) => {
      const problem = states.data.problems.find(({ title }) => title.endsWith(name));
      return problem && buildListed(states, problem);
    };
    expect(page('that one source dates')).toMatchObject({
      lines: [{ says: 'Gives dates' }],
      reading: { words: 'Dates', isQuote: false },
    });
    expect(page('with a view and no dates')).toMatchObject({
      lines: [{ says: 'Argues for this', word: 'trade and not conquest' }],
      reading: { words: 'In its words', isQuote: true },
    });
  });

  it('does not send readers elsewhere for a question that is our own title', () => {
    const problem = problemOf('P1241');
    const asked = { ...problem, title: 'Is this hard to compute?' };
    const [statement] = states.statementsByProblem.get('P1241') ?? [];
    const id = statement?.id ?? '';
    const said = (states.positionsByStatement.get(id) ?? []).map((position) => ({
      ...position,
      said_by: [...states.actors.keys()][0] ?? null,
    }));
    const index = {
      ...states,
      positionsByStatement: new Map(states.positionsByStatement).set(id, said),
    };
    expect(buildListed(index, asked)).toMatchObject({ isQuestion: true, says: null });
    expect(buildListed(index, problem)).toMatchObject({ says: { text: null } });
  });

  it('says beside a paper what its publisher said about it later', () => {
    expect(buildListed(states, problemOf('P1203'))).toMatchObject({
      headline: 'Listed as retracted by Example list one.',
      papers: [
        {
          title: 'A paper about a planet that was taken back',
          by: 'Example sky group',
          notice: { text: 'The paper was retracted, on May 1, 2022.' },
        },
      ],
    });
  });

  it('is not the page of a proof, or of a study', () => {
    expect(buildListed(states, problemOf('P900'))).toBeNull();
    expect(buildListed(states, problemOf('P941'))).toBeNull();
  });
});
