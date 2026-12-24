/** Words for fields where a result comes out of code, a test or a calculation. See SPEC 4.11. */
export const computational = {
  /** What a source with a verdict of its own can say about a result. */
  positions: [
    'reported',
    'reproduced',
    'not_reproduced',
    'superseded',
    'solved_unspecified',
    'stated_open',
  ],
  /** Somebody reports a result. Another run of it is a check of that claim, not a claim of its own. */
  effects: ['reports'],
} as const;
