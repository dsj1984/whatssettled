/** Words for fields where scholars argue for a reading of the evidence. See SPEC 4.11. */
export const interpretive = {
  /**
   * `argued` is not a word for right or wrong. What somebody argues for, such as the dates of
   * a period, is in the position's `original_word`.
   */
  positions: [
    'argued',
    // A reference work says that a puzzle was solved, such as how to read a script.
    'solved_unspecified',
  ],
  effects: [],
} as const;
