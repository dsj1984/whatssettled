import { describe, expect, it } from 'vitest';
import type { HeadlineInput } from './headline.ts';
import { securityHeadline } from './security-headline.ts';

const headline = (...positions: [by: string, value: string][]) => {
  const input: HeadlineInput = {
    claims: [],
    has_partial_claim: false,
    settled_by: [],
    claimed_by: [],
    stated_open_by: [],
    listed_open: false,
    found: null,
    unread: false,
    dissent: [],
    listed: positions.map(([name, value]) => ({ name, value, word: value, by_list: true })),
  };
  const { rule, text } = securityHeadline(input);
  return `${rule}: ${text}`;
};

describe('security headlines', () => {
  it.each<[string, [string, string][]]>([
    [
      'K1: Listed as broken by Zoo.',
      [
        ['Zoo', 'broken'],
        ['Lab', 'attack_reported'],
      ],
    ],
    ['K2: Listed as broken in some versions by Zoo.', [['Zoo', 'partly_broken']]],
    [
      'K3: A serious weakness is reported by Lab. Zoo does not list one.',
      [
        ['Zoo', 'no_attack_listed'],
        ['Lab', 'attack_reported'],
      ],
    ],
    [
      'K4: A large quantum computer would break it. Being phased out by NIST.',
      [
        ['Zoo', 'quantum_broken'],
        ['NIST', 'being_retired'],
      ],
    ],
    [
      'K5: Agencies differ. Approved by BSI and NIST. Not approved by NSA.',
      [
        ['NIST', 'approved'],
        ['NSA', 'not_approved'],
        ['BSI', 'approved'],
      ],
    ],
    [
      'K6: Approved by 4 agencies.',
      [
        ['A', 'approved'],
        ['B', 'approved'],
        ['C', 'approved'],
        ['D', 'approved'],
      ],
    ],
    [
      'K7: No confirmed serious attack on the design is listed. Smaller or unconfirmed flaws are reported by Lab.',
      [
        ['Lab', 'flaws_reported'],
        ['Zoo', 'no_attack_listed'],
      ],
    ],
    ['K8: No attack is listed. That does not show that it is safe.', [['Zoo', 'no_attack_listed']]],
    [
      'K9: Listed as open by Olympiad. We have not checked whether it still is.',
      [['Olympiad', 'stated_open']],
    ],
  ])('%s', (expected, positions) => {
    expect(headline(...positions)).toBe(expected);
  });

  it('puts an attack before the approval of an agency, and keeps both', () => {
    expect(headline(['NIST', 'approved'], ['Zoo', 'broken'])).toBe(
      'K1: Listed as broken by Zoo. Approved by NIST.',
    );
  });

  it('never counts a source that says two things as disagreeing with itself', () => {
    expect(headline(['Lab', 'attack_reported'], ['Lab', 'flaws_reported'])).toBe(
      'K3: A serious weakness is reported by Lab.',
    );
  });
});
