/** The words of a status. Browsers load this file, so what they do not need is in status-kinds.ts. */
export interface StatusGroup {
  slug: string;
  name: string;
  /** For a row in a list, beside its mark. */
  short: string;
  note: string;
}

/**
 * One group per kind of evidence on record, strongest disagreement first. The
 * catalog keeps one bit for each in 32, so there is room for 32 groups.
 */
export const STATUS_GROUPS: readonly StatusGroup[] = [
  {
    slug: 'conflicting',
    name: 'Conflicting claims',
    short: 'Conflicting claims',
    note: 'Two checked claims with opposite results',
  },
  {
    slug: 'disputed',
    name: 'Claimed, and disputed',
    short: 'Disputed',
    note: 'Someone has raised a problem that is not resolved',
  },
  {
    slug: 'accepted',
    name: 'Accepted by the field',
    short: 'Accepted by the field',
    note: 'A journal, academy or prize body has accepted it',
  },
  {
    slug: 'checked-and-read',
    name: 'Claimed, checked and read',
    short: 'Checked and read',
    note: 'Independent computer check and a named expert',
  },
  {
    slug: 'read-by-an-expert',
    name: 'Claimed and read by an expert',
    short: 'Read by an expert',
    note: 'No independent computer check on record',
  },
  {
    slug: 'independently-checked',
    name: 'Claimed and independently checked',
    short: 'Independently checked',
    note: 'No named expert review on record',
  },
  {
    slug: 'checked-by-its-authors',
    name: 'Claimed, checked only by its authors',
    short: 'Checked by its authors',
    note: 'No outside check on record',
  },
  {
    slug: 'not-checked',
    name: 'Claimed, not checked',
    short: 'Claimed, not checked',
    note: 'The proof is public',
  },
  {
    slug: 'not-public',
    name: 'Claimed, not public',
    short: 'Claimed, not public',
    note: 'There is nothing to check yet',
  },
  {
    slug: 'settled-elsewhere',
    name: 'Listed as settled elsewhere',
    short: 'Listed as settled',
    note: 'We hold no proof record',
  },
  {
    slug: 'open',
    name: 'Open',
    short: 'Open',
    note: 'No live claim of a full proof',
  },
  {
    slug: 'retracted',
    name: 'Retracted',
    short: 'Retracted',
    note: 'The publisher took the paper back',
  },
  {
    slug: 'mixed-results',
    name: 'Reported, with mixed results since',
    short: 'Mixed results',
    note: 'Later checks differ, found only part of it, or had problems with the data',
  },
  {
    slug: 'not-found-again',
    name: 'Reported, not found again',
    short: 'Not found again',
    note: 'Other people tried it and did not get the same result',
  },
  {
    slug: 'found-again',
    name: 'Reported and found again',
    short: 'Found again',
    note: 'Other people tried it and got the same result',
  },
  {
    slug: 'no-outside-repeat',
    name: 'Reported, no outside repeat',
    short: 'No outside repeat',
    note: 'We know of no other people who tried it for themselves',
  },
  {
    slug: 'disputed-in-lists',
    name: 'Listed, and disputed',
    short: 'Listed, and disputed',
    note: 'Lists give different answers, or one of them calls it disputed',
  },
  {
    slug: 'listed-as-refuted',
    name: 'Listed as refuted',
    short: 'Listed as refuted',
    note: 'A list says it turned out to be wrong',
  },
  {
    slug: 'listed-as-confirmed',
    name: 'Listed as confirmed',
    short: 'Listed as confirmed',
    note: 'A list that specialists keep says so, and no list says otherwise',
  },
  {
    slug: 'candidate',
    name: 'Listed as a candidate',
    short: 'Candidate',
    note: 'A list has it, and it is not confirmed yet',
  },
  {
    slug: 'rated',
    name: 'Stated with a confidence rating',
    short: 'Rated by confidence',
    note: 'A group of experts says how sure it is',
  },
  {
    slug: 'broken',
    name: 'Listed as broken or weakened',
    short: 'Broken or weakened',
    note: 'Somebody who tracks attacks lists a serious one',
  },
  {
    slug: 'quantum-breakable',
    name: 'Breakable by a quantum computer',
    short: 'Quantum computer breaks it',
    note: 'Safe only until somebody has a large quantum computer',
  },
  {
    slug: 'agencies-differ',
    name: 'National agencies differ',
    short: 'Agencies differ',
    note: 'They do not give the same advice about using it',
  },
  {
    slug: 'agencies-agree',
    name: 'National agencies agree',
    short: 'Agencies agree',
    note: 'All that we track give the same advice',
  },
  {
    slug: 'no-serious-attack',
    name: 'No serious attack listed',
    short: 'No serious attack listed',
    note: 'That does not show that it is safe',
  },
  {
    slug: 'sources-differ',
    name: 'Scholars give different dates',
    short: 'Dates differ',
    note: 'Sources are more than five years apart',
  },
  {
    slug: 'no-difference',
    name: 'Scholars do not differ on dates',
    short: 'Dates do not differ',
    note: 'Sources give the same dates, or only one gives any',
  },
];

/** Yes-or-no filters that work beside a field and a status. */
export const WITH_GROUPS = [
  {
    slug: 'a-disagreement',
    name: 'Sources disagree',
    note: 'At least two sources differ',
  },
  {
    slug: 'a-prize',
    name: 'Has a prize',
    note: 'Someone has offered money for an answer',
  },
  {
    slug: 'an-explanation',
    name: 'Explained in plain words',
    note: 'We have written what it asks and why it matters',
  },
] as const;
export type WithSlug = (typeof WITH_GROUPS)[number]['slug'];
