import {
  type Facts,
  factsSchema,
  type OutsideRun,
  type ReportedScore,
  reportedScoreFacts,
} from '@whatssettled/adapter-kit';
import { describe, expect, it } from 'vitest';
import type { Entry } from './entries.ts';
import { compareScore, withComparedScores } from './scores.ts';

const run = (score: number, changes: Partial<OutsideRun> = {}): OutsideRun => ({
  id: `run-${score}`,
  setting: null,
  score,
  stderr: 0.02,
  ran_at: '2026-08-10',
  link: 'https://logs.epoch.ai/run',
  ...changes,
});
const compare = (score: number, ...runs: OutsideRun[]) =>
  compareScore({ test: 'gpqa-diamond', score }, runs);

describe('a reported score beside an outside run', () => {
  it('is the same when the run comes within its margin, or does better', () => {
    expect(compare(0.86, run(0.82))?.value).toBe('passed');
    expect(compare(0.86, run(0.93))?.value).toBe('passed');
    expect(compare(0.86, run(0.81))?.value).toBe('failed');
  });

  it('counts the best run', () => {
    expect(compare(0.86, run(0.5), run(0.87), run(0.7))?.run.score).toBe(0.87);
  });

  it('tells nothing when a lower score has another reason', () => {
    expect(compare(0.86, run(0.7, { setting: 'medium' }))).toBeNull();
    expect(compare(0.86, run(0.7, { setting: 'high' }))?.value).toBe('failed');
    // Worse than guessing.
    expect(compare(0.86, run(0.1))).toBeNull();
    expect(compare(0.86)).toBeNull();
  });
});

function entry(sourceId: string, name: string, fields: object, facts: Facts): Entry {
  const id = `${sourceId}:${name}`;
  const record = { native_id: name, fields: { test: 'gpqa-diamond', ...fields } };
  return { id, sourceId, record, facts, gone: false, curated: false } as unknown as Entry;
}
function reported(source: string, name: string, model_key: string, score = 0.86): Entry {
  const fields: ReportedScore = {
    test: 'gpqa-diamond',
    model: name,
    model_key,
    organization: 'A lab',
    score,
    link: 'https://example.com/card',
    reported_at: null,
  };
  return entry(source, name, fields, factsSchema.parse(reportedScoreFacts(fields, null)));
}
const outside = (model_key: string, ...runs: OutsideRun[]) =>
  entry('epoch', model_key, { model_key, runs }, factsSchema.parse({}));
/** The claims that are left, and what each is added to. */
const claimsOf = (...entries: Entry[]) =>
  withComparedScores(entries).flatMap(({ id, facts }) =>
    facts.claims.map(({ same_as }) => [id, same_as]),
  );

describe('scores from several sources', () => {
  it('writes the check on the entry of the outside run, as part of the claim', () => {
    const [claim, check] = withComparedScores([
      reported('hugging-face', 'lab/M-1', 'm1'),
      outside('m1', run(0.7, { setting: 'high' })),
    ]);
    expect(claim?.facts.claims).toHaveLength(1);
    expect(check?.facts).toMatchObject({
      actors: [{ id: 'epoch-ai' }],
      claims: [{ same_as: 'hugging-face:lab/M-1#score' }],
      evidence: [
        {
          stance: 'attacks',
          details_json: {
            repeat: 'reproduced',
            result: 'failed',
            got: '70%, give or take 4%, with thinking set to “high”',
          },
        },
      ],
      assertions: [{ dimension: 'reproduced', value: 'failed', asserted_at: '2026-08-10' }],
    });
  });

  it('says nothing about a score without an outside run, or a run without a claim', () => {
    expect(claimsOf(reported('hugging-face', 'lab/M-1', 'm1'), outside('m2', run(0.9)))).toEqual(
      [],
    );
  });

  it('prefers the makers’ own entry over a list, and counts each run once', () => {
    const entries = [
      reported('llm-stats', 'm-1', 'm1'),
      reported('hugging-face', 'lab/M-1', 'm1'),
      outside('m1', run(0.9)),
    ];
    expect(claimsOf(...entries)).toEqual([
      ['hugging-face:lab/M-1', null],
      ['epoch:m1', 'hugging-face:lab/M-1#score'],
    ]);
  });

  it('leaves out a name that two makers use', () => {
    const makers = ['lab/M-1', 'other/M-1'].map((name) => reported('hugging-face', name, 'm1'));
    expect(claimsOf(...makers, outside('m1', run(0.9)))).toEqual([]);
  });

  it('finds a model by its name without a date when there is just one', () => {
    const mini = reported('llm-stats', 'o3-mini', 'o3mini');
    const dated = outside('o3mini20250131', run(0.9));
    expect(claimsOf(mini, dated)).toHaveLength(2);
    expect(claimsOf(mini, dated, outside('o3mini20250601', run(0.9)))).toEqual([]);
    expect(claimsOf(mini, outside('o3minihigh', run(0.9)))).toEqual([]);
  });

  it('leaves out what its source no longer lists', () => {
    const gone = { ...reported('hugging-face', 'lab/M-1', 'm1'), gone: true };
    const [, check] = withComparedScores([gone, outside('m1', run(0.9))]);
    expect(check?.facts.claims).toEqual([]);
  });
});
