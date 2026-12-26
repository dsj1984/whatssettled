/** Words for fields where a proof can settle a question. See SPEC 3.3. */
export const formal = {
  /** What a source can say about a statement. */
  positions: [
    'open',
    'stated_open',
    'claimed',
    'proved',
    'disproved',
    'solved_unspecified',
    'partly_settled',
    'independent',
    'prize_undecided',
    'prize_awarded',
  ],
  /** What a claim does to the statement it is attached to. */
  effects: ['proves', 'disproves', 'partial', 'independent', 'translates'],
} as const;
