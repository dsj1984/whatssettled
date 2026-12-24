import {
  DIMENSION_NAMES,
  DIMENSIONS,
  type Dimension,
  type PositionValue,
  vocabularyFor,
} from '@whatssettled/core';

const DIMENSION_WORDS: Record<Dimension, string> = {
  claimed: 'Somebody says they have a proof or a disproof, or reports a finding',
  formalized: 'How much of it is written in a proof language. That does not mean anyone ran it',
  machine_checked: 'A proof checker was run on it',
  replicated:
    'Somebody who did not make the claim ran the check again, or derived the result again. For a finding, a study with new data. For a computed result, code or a method of their own',
  reproduced: 'The same data, code or test was run again',
  agent_reviewed: 'An AI system read it',
  human_reviewed: 'A named person who did not make the claim read all of it',
  community_accepted: 'A journal, academy or prize body gave its verdict',
  refuted: 'Somebody objected. disputed: not resolved. rebutted: the objection was answered',
  superseded: 'A newer version replaced it',
  retracted: 'The publisher corrected the paper, warned about it or took it back',
};

/** The parts of a status vector, in reader's words. */
export const DIMENSION_TABLE = DIMENSION_NAMES.map((id) => ({
  id,
  say: DIMENSION_WORDS[id],
  values: DIMENSIONS[id].values,
}));

const POSITION_MEANINGS: Partial<Record<PositionValue, string>> = {
  open: 'Not settled',
  stated_open: 'Open when it was asked. The source has not checked again since',
  claimed: 'Still open there, but the source knows of a claim',
  proved: 'Settled: the statement is true',
  disproved: 'Settled: the statement is false',
  solved_unspecified: 'Settled, and the source does not say which way',
  independent: 'It can be neither proved nor disproved from the usual axioms',
  prize_undecided: 'The prize for it has not been awarded. That says nothing about a proof',
  prize_awarded: 'The prize for it has been awarded',
};

/** What a registry can say about a mathematical statement. */
export const POSITION_TABLE = vocabularyFor('formal').positions.map((id) => ({
  id,
  say: POSITION_MEANINGS[id] ?? id,
}));
