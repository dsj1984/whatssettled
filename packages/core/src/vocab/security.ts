/** Words for fields that ask whether something is safe to use. See SPEC 4.11. */
export const security = {
  positions: [
    // What someone who tracks attacks says.
    'broken',
    'partly_broken',
    'attack_reported',
    'quantum_broken',
    'flaws_reported',
    'no_attack_listed',
    // What an agency tells people to use.
    'approved',
    'approved_with_limits',
    'being_retired',
    'not_approved',
    // What a paper asks about ciphers in general.
    'stated_open',
  ],
  effects: [],
} as const;
