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
    rule: 'H16',
    say: 'Settled, according to (source).',
    when: 'A source says so, and no source that we read says otherwise. We have no claim on file',
  },
  {
    rule: 'H18',
    say: 'Settled in part, according to (source).',
    when: 'The page is about a whole collection, and a part of it has no checked answer yet',
  },
  {
    rule: 'H10',
    say: 'Listed as settled by (source). We hold no proof record.',
    when: 'A source says so, another one differs, and we have no claim on file',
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
    say: '(Source) notes a claim. We hold no record of it.',
    when: 'A source we track mentions a claim that we have not recorded. Begins with “Open.” if another source lists it as open',
  },
  {
    rule: 'H17',
    say: 'Listed as open by (source). We have not checked whether it still is.',
    when: 'A source repeats that it was open when it was asked, and nothing else is on record',
  },
  {
    rule: 'H19',
    say: 'Open. A paper names this problem, and we have not read it yet.',
    when: 'An automatic reader has not looked at the paper, or could not tell what it says',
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

/** The security table of SPEC 4.11, for schemes and algorithms in cryptography. */
export const SECURITY_HEADLINE_TABLE = [
  {
    rule: 'K1',
    say: 'Listed as broken by (source).',
    when: 'Somebody who tracks attacks says so for every version of its settings',
  },
  {
    rule: 'K2',
    say: 'Listed as broken in some versions by (source).',
    when: 'The same, for some of its settings and not for others',
  },
  {
    rule: 'K3',
    say: 'A serious weakness is reported by (source).',
    when: 'A confirmed serious flaw in the design, or a warning about one',
  },
  {
    rule: 'K4',
    say: 'A large quantum computer would break it.',
    when: 'It is safe only as long as nobody has such a machine',
  },
  {
    rule: 'K5',
    say: 'Agencies differ.',
    when: 'National agencies do not give the same advice. Who says what follows',
  },
  {
    rule: 'K6',
    say: 'Approved by (agencies).',
    when: 'All agencies on record give the same advice, which can also be not to use it',
  },
  {
    rule: 'K7',
    say: 'No confirmed serious attack on the design is listed.',
    when: 'Only smaller flaws, unproven leads or mistakes in the code are reported',
  },
  {
    rule: 'K8',
    say: 'No attack is listed. That does not show that it is safe.',
    when: 'Nothing found',
  },
  {
    rule: 'K9',
    say: 'Listed as open by (source). We have not checked whether it still is.',
    when: 'A paper asks it about ciphers in general',
  },
] as const;

/** The interpretive table of SPEC 4.11, for the dates of historical periods. */
export const INTERPRETIVE_HEADLINE_TABLE = [
  {
    rule: 'I5',
    say: 'Settled, according to (source).',
    when: 'A reference work lists it as solved, such as how to read a script',
  },
  {
    rule: 'I6',
    say: 'Listed as open by (source). We have not checked whether it still is.',
    when: 'A list names it as an open question',
  },
  {
    rule: 'I1',
    say: '(Number) sources differ. They put its (start or end) from (year) to (year)',
    when: 'Two of them are more than five years apart',
  },
  {
    rule: 'I2',
    say: '(Number) sources give the same dates:',
    when: 'None are more than five years apart',
  },
  { rule: 'I3', say: 'One source dates this:', when: 'Only one is on record' },
  {
    rule: 'I4',
    say: 'Scholars have views on this.',
    when: 'A view is on record that is not a pair of dates',
  },
] as const;

/** The rows of SPEC 4.11 for a page that rests on lists. They come before the table above. */
export const LISTED_HEADLINE_TABLE = [
  {
    rule: 'E21',
    say: 'Approved early. The approval was later withdrawn, according to (source).',
    when: 'The regulator lists the use as withdrawn. It does not say why',
  },
  {
    rule: 'E20',
    say: 'Approved early. The required trials later confirmed a benefit, according to (source).',
    when: 'The regulator lists the benefit as verified',
  },
  {
    rule: 'E19',
    say: 'Approved early. The trials that must confirm a benefit are not finished, according to (source).',
    when: 'The regulator lists the trials as ongoing',
  },
  {
    rule: 'E13',
    say: 'Sources disagree. (Source) says “(its words)”, and (source) says “(its words)”.',
    when: 'Two lists give answers that do not go together',
  },
  {
    rule: 'E23',
    say: 'Discarded by science, according to (source).',
    when: 'A reference work lists it as a theory that was given up',
  },
  {
    rule: 'E22',
    say: 'Settled, according to (source).',
    when: 'A reference work lists it as a puzzle that was solved',
  },
  {
    rule: 'E33',
    say: 'Settled in part, according to (source).',
    when: 'The page is about a whole topic, and a part of what the source lists there is in doubt',
  },
  {
    rule: 'E24',
    say: 'Recognized with the (prize).',
    when: 'The discovery earned a prize. That honors the work, and does not say that the answer is final',
  },
  {
    rule: 'E26',
    say: 'Supported by the evidence, according to (source).',
    when: 'A review weighed the studies together and says yes',
  },
  {
    rule: 'E28',
    say: 'Recommended by (source).',
    when: 'A panel of experts weighed benefits and harms and advises it',
  },
  {
    rule: 'E29',
    say: 'Advised against by (source).',
    when: 'The same, and the panel advises against it',
  },
  {
    rule: 'E42',
    say: 'Weakly recommended by (source).',
    when: 'The panel suggests it, on evidence that new studies may still overturn',
  },
  {
    rule: 'E43',
    say: 'Weakly advised against by (source).',
    when: 'The same, and the panel suggests not to do it',
  },
  {
    rule: 'E30',
    say: 'Approved by (source).',
    when: 'An office allows it. That is a decision, and not a study',
  },
  { rule: 'E31', say: 'Rejected by (source).', when: 'An office refused it' },
  {
    rule: 'E34',
    say: 'Wiped out, according to (source).',
    when: 'A disease that nobody catches any more, anywhere',
  },
  {
    rule: 'E35',
    say: 'Can be cured, according to (source).',
    when: 'A health agency says that treatment ends the disease',
  },
  {
    rule: 'E36',
    say: 'Can be cured in some cases, according to (source).',
    when: 'It depends on the kind of disease, on the stage, or on who can have the treatment',
  },
  {
    rule: 'E37',
    say: 'No cure yet, according to (source).',
    when: 'Treatment can still help, and the page says how far',
  },
  {
    rule: 'E38',
    say: 'A medicine for it is approved, according to (source).',
    when: 'An approved use names the disease. The medicine may ease it and not cure it',
  },
  {
    rule: 'E39',
    say: 'We found no approved medicine for it on the list of (source).',
    when: 'No approved use names the disease. Other treatment may exist',
  },
  {
    rule: 'E40',
    say: 'Most people get better, according to (source).',
    when: 'The body often clears the disease, with or without treatment',
  },
  {
    rule: 'E41',
    say: 'Can be treated, according to (source). We found no clear statement about a cure.',
    when: 'The source describes a treatment and does not say whether it ends the disease',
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
    say: 'Tested and not found, according to (source).',
    when: 'The source knows of attempts that failed, or a review says that there is no effect or next to none',
  },
  {
    rule: 'E46',
    say: 'No, according to (source).',
    when: 'An organization answers the question with a no',
  },
  {
    rule: 'E44',
    say: 'Considered unlikely, according to (source).',
    when: 'The source doubts it, and nobody has ruled it out',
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
    rule: 'E27',
    say: 'Some evidence supports it, according to (source). That is not enough to be sure.',
    when: 'A review weighed the studies and found them too few or too weak for a clear yes',
  },
  {
    rule: 'E12',
    say: 'Listed as a candidate by (source). Not confirmed yet.',
    when: 'No list has confirmed it',
  },
  {
    rule: 'E45',
    say: 'No clear answer, according to (source).',
    when: 'A review weighed the studies and found no clear effect, which does not rule one out',
  },
  {
    rule: 'E32',
    say: 'Too little evidence to say, according to (source).',
    when: 'A review or a panel looked, and the studies do not allow an answer',
  },
  {
    rule: 'E25',
    say: 'Listed as open by (source). We have not checked whether it still is.',
    when: 'A list names it as an open question, and no list says anything else',
  },
] as const;

/** The second table of SPEC 4.11, for results that come out of code, a test or a calculation. */
export const COMPUTED_HEADLINE_TABLE = [
  {
    rule: 'C1',
    say: 'The paper behind this has been retracted.',
    when: 'The publisher or Retraction Watch lists a retraction',
  },
  {
    rule: 'C2',
    say: 'Reported. Outside checks had different results.',
    when: 'Checks by other people do not agree',
  },
  {
    rule: 'C3',
    say: 'Reported, but an outside check did not get the same result.',
    when: 'Every check by other people came out another way',
  },
  {
    rule: 'C4',
    say: 'Reported, and an independent attempt got the same result.',
    when: 'Other people got there with code or methods of their own',
  },
  {
    rule: 'C5',
    say: 'Reported, and somebody else ran the same thing and got the same result.',
    when: 'Other people used the same code, test or steps',
  },
  {
    rule: 'C6',
    say: 'Reported, and an outside check got only part of the result.',
    when: 'Some of it came out the same, and some did not',
  },
  {
    rule: 'C7',
    say: 'Reported. The only checks we know of are by the people who reported it.',
    when: 'Nobody else has a check on record',
  },
  {
    rule: 'C9',
    say: 'Settled, according to (source).',
    when: 'A reference work lists it as solved, and we hold no report of our own',
  },
  {
    rule: 'C10',
    say: 'Listed as open by (source). We have not checked whether it still is.',
    when: 'A list names it as an open question, and we hold no report of our own',
  },
  { rule: 'C8', say: 'Reported. We know of no outside check.', when: 'Nothing found' },
] as const;

/** Every rule there is. A new table joins here, and the API and the tests follow. */
export const ALL_HEADLINES = [
  ...HEADLINE_TABLE,
  ...LISTED_HEADLINE_TABLE,
  ...FINDING_HEADLINE_TABLE,
  ...COMPUTED_HEADLINE_TABLE,
  ...SECURITY_HEADLINE_TABLE,
  ...INTERPRETIVE_HEADLINE_TABLE,
];
