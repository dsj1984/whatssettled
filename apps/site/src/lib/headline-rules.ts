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
