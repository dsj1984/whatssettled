import type { Change, Paper, PaperProblem } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { answerIn, whatHappened } from './change-text.ts';
import type { SiteIndex } from './dataset.ts';
import { headlineOf } from './status.ts';
import { states } from './testing.ts';

describe('the kind of answer a paper claims', () => {
  it.each([
    ["A counterexample to Jacobson's conjecture", 'a counterexample'],
    ['A quantitative full degree theorem and a proof of the Krzyż conjecture', 'a proof'],
    ['Disproof of a conjecture', 'a disproof'],
    ['Strict hot spots of second Neumann eigenfunctions', 'an answer'],
    ['No counterexample below a million', 'an answer'],
  ])('%s', (title, answer) => {
    expect(answerIn(title)).toBe(answer);
  });
});

describe('what happened', () => {
  const statement = states.data.statements.find(
    (s) => headlineOf(states, s).headline_rule === 'H15',
  );
  if (!statement) throw new Error('No statement rests on a found paper');
  const found = states.papersByProblem
    .get(statement.problem_id)
    ?.find(({ link }) => link.statement_ids_json.includes(statement.id));
  if (!found) throw new Error('The paper is missing');
  const change: Change = {
    id: 'h_1',
    statement_id: statement.id,
    at: `${found.paper.version_date.slice(0, 10)}T12:00:00Z`,
    kind: 'headline',
    before_text: 'Open. We know of no claimed proof.',
    after_text: headlineOf(states, statement).headline_text,
    source_url: found.paper.url,
  };
  const say = (paper: Partial<Paper>, at = change.at) => {
    const link: PaperProblem = { ...found.link, says: 'settles' };
    const index: SiteIndex = {
      ...states,
      papersByProblem: new Map([
        [statement.problem_id, [{ paper: { ...found.paper, kind: 'paper', ...paper }, link }]],
      ]),
      data: { ...states.data, positions: [] },
      claimLinksByStatement: new Map(),
    };
    return whatHappened(index, { ...change, at });
  };

  it('names who claimed what, and where', () => {
    const title = "A counterexample to Jacobson's conjecture";
    expect(say({ title, authors_json: ['A. Fang', 'B. Bell'] })).toMatch(
      /^A\. Fang and B\. Bell claimed a counterexample in a new .+ paper\.$/,
    );
    expect(say({ title, authors_json: ['A. Fang', 'B. Bell', 'C. Dee'] })).toMatch(
      /^A\. Fang and 2 others claimed/,
    );
  });

  it('says how a source changed its answer', () => {
    const [position] = states.data.positions;
    if (!position) throw new Error('No position');
    const seen = (observed_at: string, value: string) => ({
      ...position,
      statement_id: statement.id,
      observed_at,
      value,
      asserted_at: null,
      source_record_version_id: null,
    });
    const say = (value: string) =>
      whatHappened(
        {
          ...states,
          data: {
            ...states.data,
            positions: [seen('2026-12-20T05:00:00Z', value), seen('2026-12-01T00:00:00Z', 'open')],
          },
        },
        { ...change, at: '2026-12-20T06:00:00Z' },
      );
    expect(say('proved')).toMatch(/ changed its answer from “open” to “proved”\.$/);
    expect(say('claimed')).toMatch(/ now notes a claimed answer\.$/);
  });

  it('does not call an old paper new', () => {
    expect(say({ authors_json: ['A. Fang'] }, '2027-12-01T00:00:00Z')).not.toContain('new');
  });

  it('keeps the words of a change that is not about a headline', () => {
    const [own] = states.data.changes.filter(({ kind }) => kind !== 'headline');
    expect(own && whatHappened(states, own)).toBe(own?.after_text);
  });
});
