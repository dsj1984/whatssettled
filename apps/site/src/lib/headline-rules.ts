/** The rule table of SPEC 3.3 in reader's words. A test holds it to the real rules. */
export const HEADLINE_TABLE = [
  {
    rule: 'H1',
    say: 'Conflicting claims. Both have passed computer checks.',
    when: 'Two live claims, opposite results',
  },
  {
    rule: 'H2',
    say: 'A proof is claimed, and the claim is disputed.',
    when: 'A problem was raised and not resolved',
  },
  {
    rule: 'H3',
    say: 'Proved, and accepted by (name).',
    when: 'A journal, academy or prize body accepted it',
  },
  {
    rule: 'H4',
    say: 'A proof is claimed. Computer-checked independently and read by a named expert.',
    when: 'Both kinds of check on record',
  },
  {
    rule: 'H5',
    say: 'A proof is claimed and has been read by a named expert.',
    when: 'Expert reading, no independent computer check',
  },
  {
    rule: 'H6',
    say: 'A proof is claimed and independently computer-checked. No named expert review yet.',
    when: 'Someone other than the authors ran the check',
  },
  {
    rule: 'H7',
    say: "A proof is claimed. Only the authors' own computer check is on record.",
    when: 'No outside check found',
  },
  {
    rule: 'H8',
    say: 'A proof is claimed. No check is on record yet.',
    when: 'The proof is public. With a failed or partial check it says “No passed check”',
  },
  { rule: 'H9', say: 'A proof is claimed, but it is not public.', when: 'Nothing to check' },
  {
    rule: 'H10',
    say: 'Listed as settled by (source). We hold no proof record.',
    when: 'A registry says so, and we have no claim on file',
  },
  { rule: 'H11', say: 'Open. An earlier claim was (withdrawn or refuted).', when: 'No live claim' },
  {
    rule: 'H15',
    say: 'Open. (A paper or a post) says this is settled. We know of no check of it.',
    when: 'An automatic reader found it. No source we read has recorded it',
  },
  {
    rule: 'H12',
    say: 'Open. Partial results are claimed.',
    when: 'A claim covers only part of the statement',
  },
  {
    rule: 'H14',
    say: 'Open. (Source) notes a claim. We hold no record of it.',
    when: 'A source we track mentions a claim that we have not recorded',
  },
  { rule: 'H13', say: 'Open. We know of no claimed proof.', when: 'Nothing found' },
] as const;

/** The table of SPEC 4.11, for findings that a study reports. */
export const FINDING_HEADLINE_TABLE = [
  {
    rule: 'E1',
    say: 'The paper behind this has been retracted.',
    when: 'The publisher or Retraction Watch lists a retraction',
  },
  {
    rule: 'E3',
    say: 'Repeat studies of this paper had different results.',
    when: 'Studies by other people, with new data, do not agree',
  },
  {
    rule: 'E4',
    say: 'Reported, but a repeat study did not find it.',
    when: 'Every study by other people with new data came out the other way',
  },
  {
    rule: 'E5',
    say: 'Reported, and found again by a repeat study.',
    when: 'Every study by other people with new data agrees',
  },
  {
    rule: 'E10',
    say: 'Reported, and only partly found again by a repeat study.',
    when: 'Some of what was tested came out the same, and some did not',
  },
  {
    rule: 'E6',
    say: 'Reported, but running the same data again raised problems.',
    when: 'No repeat with new data, and the numbers did not hold up in full',
  },
  {
    rule: 'E7',
    say: 'Reported. The same data gives the same result. We know of no repeat with new data.',
    when: 'Someone else ran the analysis again',
  },
  {
    rule: 'E11',
    say: 'Reported. The only repeat studies we know of share an author with the paper.',
    when: 'Nobody else has a study on record',
  },
  { rule: 'E9', say: 'Reported. We know of no outside check.', when: 'Nothing found' },
] as const;

/** The rows of SPEC 4.11 for a page that rests on lists. They come before the table above. */
export const LISTED_HEADLINE_TABLE = [
  {
    rule: 'E13',
    say: 'Sources disagree. (Source) says confirmed, and (source) says refuted.',
    when: 'Two lists give answers that do not go together',
  },
  {
    rule: 'E8',
    say: 'Listed as confirmed by (source).',
    when: 'A list says so, and no list says otherwise',
  },
  { rule: 'E2', say: 'Listed as refuted by (source).', when: 'It turned out to be wrong' },
  { rule: 'E16', say: 'Listed as retracted by (source).', when: 'It was taken back' },
  {
    rule: 'E15',
    say: 'Tried again and not found, according to (source).',
    when: 'The source knows of attempts that failed',
  },
  {
    rule: 'E14',
    say: 'Listed as disputed by (source).',
    when: 'With results that differ it says “with mixed results”',
  },
  {
    rule: 'E18',
    say: 'Stated with (high, medium or low) confidence by (source).',
    when: 'A group of experts rates how sure it is',
  },
  {
    rule: 'E12',
    say: 'Listed as a candidate by (source). Not confirmed yet.',
    when: 'No list has confirmed it',
  },
] as const;
