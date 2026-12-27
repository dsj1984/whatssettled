import { beforeEach, describe, expect, it } from 'vitest';
import { deriveDiscrepancies } from './discrepancy.ts';
import type { Listed } from './headline.ts';
import { listedHeadline } from './listed-headline.ts';
import { World } from './testing.ts';
import type { VerdictKind } from './verdict-kinds.ts';

let world: World;
beforeEach(() => {
  world = new World();
  for (const field of world.data.fields) field.tier = 'empirical';
});

/** The headline when each source says one of these. */
function headline(...values: string[]) {
  values.forEach((value, i) => {
    world.position('abcdef'.charAt(i), value);
  });
  world.data.discrepancies.push(...deriveDiscrepancies(world.data, '2027-01-01T00:00:00.000Z'));
  return world.headline;
}

describe('a page that rests on lists', () => {
  it.each([
    [['confirmed'], 'E8', 'Listed as confirmed by Registry A.'],
    [['confirmed', 'confirmed'], 'E8', 'Listed as confirmed by Registry A and Registry B.'],
    [['refuted'], 'E2', 'Listed as refuted by Registry A.'],
    [['retracted'], 'E16', 'Listed as retracted by Registry A.'],
    [['not_replicated'], 'E15', 'Tested and not found, according to Registry A.'],
    [['disputed'], 'E14', 'Listed as disputed by Registry A.'],
    [['mixed'], 'E14', 'Listed with mixed results by Registry A.'],
    [['partly_settled'], 'E33', 'Settled in part, according to Registry A.'],
    [
      ['approved_early'],
      'E19',
      'Approved early. The trials that must confirm a benefit are not finished, according to Registry A.',
    ],
    [
      ['benefit_verified'],
      'E20',
      'Approved early. The required trials later confirmed a benefit, according to Registry A.',
    ],
    [
      ['approval_withdrawn'],
      'E21',
      'Approved early. The approval was later withdrawn, according to Registry A.',
    ],
    [['solved_unspecified'], 'E22', 'Settled, according to Registry A.'],
    [['discarded'], 'E23', 'Discarded by science, according to Registry A.'],
    [['awarded'], 'E24', 'Recognized with the Registry A.'],
    [
      ['stated_open'],
      'E25',
      'Listed as open by Registry A. We have not checked whether it still is.',
    ],
    [['stated_open', 'solved_unspecified'], 'E22', 'Settled, according to Registry B.'],
    [['stated_open', 'disputed'], 'E14', 'Listed as disputed by Registry B.'],
    [['candidate'], 'E12', 'Listed as a candidate by Registry A. Not confirmed yet.'],
    [['assessed_high'], 'E18', 'Stated with high confidence by Registry A.'],
    [
      ['assessed_high', 'assessed_low'],
      'E18',
      'Stated with high confidence by Registry A, and with low confidence by Registry B.',
    ],
    [
      ['confirmed', 'refuted'],
      'E13',
      'Sources disagree. Registry A says “confirmed”, and Registry B says “refuted”.',
    ],
    [
      ['reported', 'disputed'],
      'E13',
      'Sources disagree. Registry A says “reported”, and Registry B says “disputed”.',
    ],
    [
      ['confirmed', 'candidate'],
      'E8',
      'Listed as confirmed by Registry A. 1 source still says candidate.',
    ],
    [['reported'], 'E9', 'Reported. We know of no outside check.'],
    [['reported', 'not_replicated'], 'E15', 'Tested and not found, according to Registry B.'],
  ])('%j gives %s', (values, rule, text) => {
    expect(headline(...values)).toEqual([rule, text]);
  });

  it('sums up what three or more sources say', () => {
    expect(headline('confirmed', 'refuted', 'refuted')).toEqual([
      'E13',
      'Sources disagree. Registry A says confirmed, and Registry B and Registry C say refuted.',
    ]);
  });

  it('does not quote a long text', () => {
    world.position('a', 'confirmed');
    world.position('b', 'refuted');
    const [, second] = world.data.positions;
    if (!second) throw new Error('No positions');
    second.original_word = 'x'.repeat(61);
    expect(headline()[1]).toBe(
      'Sources disagree. Registry A says confirmed, and Registry B says refuted.',
    );
  });

  it('names who gives the verdict, and not the list that passes it on', () => {
    world.position('a', 'confirmed');
    world.position('a', 'refuted', { record: 'second' });
    const [first, second] = world.data.positions;
    if (!first || !second) throw new Error('No positions');
    first.said_by = 'outsider';
    second.said_by = 'journal';
    expect(headline()).toEqual([
      'E13',
      'Sources disagree. The outsider says “confirmed”, and The journal says “refuted”.',
    ]);
    expect(world.data.discrepancies).toHaveLength(1);
  });
});

describe('disagreements between lists', () => {
  it.each([
    [['confirmed', 'refuted'], 1],
    [['confirmed', 'candidate'], 1],
    [['confirmed', 'reported'], 0],
    [['reported', 'not_replicated'], 0],
    [['assessed_high', 'assessed_medium'], 0],
  ])('%j make %i', (values, count) => {
    headline(...values);
    expect(world.data.discrepancies).toHaveLength(count);
  });
});

describe('a word that rests on more than a list', () => {
  const said = (value: string, kind: VerdictKind | null, name = 'Registry A'): Listed => ({
    name,
    value,
    word: value,
    by_list: true,
    kind,
  });

  it.each([
    ['confirmed', 'evidence', 'E26', 'Supported by the evidence, according to Registry A.'],
    [
      'candidate',
      'evidence',
      'E27',
      'Some evidence supports it, according to Registry A. That is not enough to be sure.',
    ],
    ['stated_open', 'evidence', 'E32', 'Too little evidence to say, according to Registry A.'],
    ['not_replicated', 'evidence', 'E15', 'Tested and not found, according to Registry A.'],
    ['unlikely', 'evidence', 'E44', 'Considered unlikely, according to Registry A.'],
    ['inconclusive', 'evidence', 'E45', 'No clear answer, according to Registry A.'],
    ['not_replicated', 'answer', 'E46', 'No, according to Registry A.'],
    [
      'stated_open',
      'answer',
      'E25',
      'Listed as open by Registry A. We have not checked whether it still is.',
    ],
    ['confirmed', 'advice', 'E28', 'Recommended by Registry A.'],
    ['not_replicated', 'advice', 'E29', 'Advised against by Registry A.'],
    ['candidate', 'advice', 'E42', 'Weakly recommended by Registry A.'],
    ['disputed', 'advice', 'E43', 'Weakly advised against by Registry A.'],
    ['confirmed', 'regulator', 'E30', 'Approved by Registry A.'],
    ['refuted', 'regulator', 'E31', 'Rejected by Registry A.'],
    ['candidate', 'cure', 'E40', 'Most people get better, according to Registry A.'],
    [
      'reported',
      'cure',
      'E41',
      'Can be treated, according to Registry A. We found no clear statement about a cure.',
    ],
    ['solved_unspecified', 'cure', 'E34', 'Wiped out, according to Registry A.'],
    ['confirmed', 'cure', 'E35', 'Can be cured, according to Registry A.'],
    ['mixed', 'cure', 'E36', 'Can be cured in some cases, according to Registry A.'],
    ['stated_open', 'cure', 'E37', 'No cure yet, according to Registry A.'],
    ['confirmed', 'medicine', 'E38', 'A medicine for it is approved, according to Registry A.'],
    [
      'stated_open',
      'medicine',
      'E39',
      'We found no approved medicine for it on the list of Registry A.',
    ],
  ] as const)('says %s of %s', (value, kind, rule, text) => {
    expect(listedHeadline({ listed: [said(value, kind)], dissent: [] })).toEqual({
      rule,
      text,
      best_claim: null,
    });
  });

  it('shows what the others say beside a source that calls it unlikely', () => {
    const doubted = said('unlikely', 'evidence');
    const headline = (value: string) =>
      listedHeadline({ listed: [doubted, said(value, 'evidence', 'Registry B')], dissent: [] })
        ?.text;
    expect(headline('stated_open')).toBe(
      'Considered unlikely, according to Registry A. Too little evidence to say, according to Registry B.',
    );
    expect(headline('candidate')).toBe(
      'Considered unlikely, according to Registry A. There is some evidence for it, according to Registry B.',
    );
    expect(headline('confirmed')).toMatch(/^Sources disagree\./);
  });

  it('puts our own description of a source in no quotation marks', () => {
    const listed = [
      { ...said('confirmed', 'evidence'), word: 'less concern, verified', described: true },
      { ...said('unlikely', 'evidence', 'Registry B'), word: 'Unlikely' },
    ];
    expect(listedHeadline({ listed, dissent: [] })?.text).toBe(
      'Sources disagree. Registry A says less concern, verified, and Registry B says “Unlikely”.',
    );
  });

  it('keeps the plain word when the sources rest on different things', () => {
    const listed = [said('confirmed', 'evidence'), said('confirmed', null, 'Registry B')];
    expect(listedHeadline({ listed, dissent: [] })?.rule).toBe('E8');
  });
});
