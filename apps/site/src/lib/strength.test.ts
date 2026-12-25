import type { Evidence, Statement } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import type { SiteIndex } from './dataset.ts';
import { strengthNote } from './strength.ts';
import { states } from './testing.ts';

const [statement] = states.data.statements as [Statement];
const [position] = states.data.positions;
const [link] = [...states.claimLinksByStatement.values()].flat();
const [evidence] = states.data.evidence;
if (!position || !link || !evidence) throw new Error('The fixtures are empty');

const graded = (source_id: string, ...words: string[]) => {
  const positions = words.map((original_word) => ({
    ...position,
    source_id,
    original_word,
    derived_from_position: null,
  }));
  const index: SiteIndex = {
    ...states,
    positionsByStatement: new Map([[statement.id, positions]]),
    claimLinksByStatement: new Map(),
  };
  return strengthNote(index, statement);
};

type Study = [repeat: string, result: string | null, shares: boolean];
const repeated = (...studies: Study[]) => {
  const rows = studies.map(
    ([repeat, result, shares_authors]): Evidence => ({
      ...evidence,
      details_json: { repeat, result, shares_authors, by: 'A', title: 'B' },
    }),
  );
  const index: SiteIndex = {
    ...states,
    positionsByStatement: new Map(),
    claimLinksByStatement: new Map([[statement.id, [link]]]),
    evidenceByClaim: new Map([[link.claim_id, rows]]),
  };
  return strengthNote(index, statement);
};

describe('how strong a source says the evidence is', () => {
  it.each([
    ['ipcc-embers', ['medium confidence'], 'Medium confidence'],
    ['nca5', ['very likely, high confidence'], 'High confidence'],
    [
      'nca5',
      ['very likely, very high confidence; medium confidence'],
      'Medium to very high confidence',
    ],
    ['nca5', ['medium to high confidence'], 'Medium to high confidence'],
    ['nca5', ['unequivocal'], null],
    ['gencc', ['Definitive', 'Strong', 'Definitive'], 'Strong to definitive evidence'],
    ['gencc', ['Limited'], 'Limited evidence'],
    ['gencc', ['No Known Disease Relationship'], null],
    ['particle-data-group', ['**** Existence is certain, and more.'], 'Existence is certain'],
    ['particle-data-group', ['• Indicates established particles.'], null],
    ['uniprot', ['Inferred from homology'], 'Inferred from homology'],
    ['uniprot', ['Uncertain'], null],
    ['formal-conjectures', ['high confidence'], null],
  ])('%s: %j', (source, words, note) => {
    expect(graded(source, ...words)).toBe(note);
  });
});

describe('how often others repeated it', () => {
  it('counts each result, and says when it was only one study', () => {
    expect(repeated(['replicated', 'passed', false])).toBe('1 repeat study');
    expect(
      repeated(
        ['replicated', 'passed', false],
        ['replicated', 'failed', false],
        ['replicated', 'failed', false],
      ),
    ).toBe('1 found it, 2 did not');
  });

  it('leaves out the authors themselves, and what gave no clear result', () => {
    expect(repeated(['replicated', 'passed', true], ['replicated', null, false])).toBeNull();
  });

  it('calls a run of the same data a re-run, and drops it beside new data', () => {
    expect(repeated(['reproduced', 'passed', false])).toBe('1 re-run');
    expect(repeated(['reproduced', 'failed', false], ['replicated', 'passed', false])).toBe(
      '1 repeat study',
    );
  });
});
