/** Who stands behind a value. Shown as a shape, so it survives print and color blindness. */
export type Mark = 'other' | 'claimant' | 'none' | 'problem';

/** A list also needs "settled according to a source", for which we hold no claim to mark. */
export type StatusMark = Mark | 'listed';

export interface StatusGroup {
  slug: string;
  name: string;
  /** For a row in a list, beside its mark. */
  short: string;
  note: string;
  mark: StatusMark;
  rules: readonly string[];
}

/** One group per kind of evidence on record, strongest disagreement first. */
export const STATUS_GROUPS: readonly StatusGroup[] = [
  {
    slug: 'conflicting',
    name: 'Conflicting claims',
    short: 'Conflicting claims',
    note: 'Two checked claims with opposite results',
    mark: 'problem',
    rules: ['H1'],
  },
  {
    slug: 'disputed',
    name: 'Claimed, and disputed',
    short: 'Disputed',
    note: 'Someone has raised a problem that is not resolved',
    mark: 'problem',
    rules: ['H2'],
  },
  {
    slug: 'accepted',
    name: 'Accepted by the field',
    short: 'Accepted by the field',
    note: 'A journal, academy or prize body has accepted it',
    mark: 'other',
    rules: ['H3'],
  },
  {
    slug: 'checked-and-read',
    name: 'Claimed, checked and read',
    short: 'Checked and read',
    note: 'Independent computer check and a named expert',
    mark: 'other',
    rules: ['H4'],
  },
  {
    slug: 'read-by-an-expert',
    name: 'Claimed and read by an expert',
    short: 'Read by an expert',
    note: 'No independent computer check on record',
    mark: 'other',
    rules: ['H5'],
  },
  {
    slug: 'independently-checked',
    name: 'Claimed and independently checked',
    short: 'Independently checked',
    note: 'No named expert review on record',
    mark: 'other',
    rules: ['H6'],
  },
  {
    slug: 'checked-by-its-authors',
    name: 'Claimed, checked only by its authors',
    short: 'Checked by its authors',
    note: 'No outside check on record',
    mark: 'claimant',
    rules: ['H7'],
  },
  {
    slug: 'not-checked',
    name: 'Claimed, not checked',
    short: 'Claimed, not checked',
    note: 'The proof is public',
    mark: 'claimant',
    rules: ['H8'],
  },
  {
    slug: 'not-public',
    name: 'Claimed, not public',
    short: 'Claimed, not public',
    note: 'There is nothing to check yet',
    mark: 'claimant',
    rules: ['H9'],
  },
  {
    slug: 'settled-elsewhere',
    name: 'Listed as settled elsewhere',
    short: 'Listed as settled',
    note: 'We hold no proof record',
    mark: 'listed',
    rules: ['H10'],
  },
  {
    slug: 'open',
    name: 'Open',
    short: 'Open',
    note: 'No live claim of a full proof',
    mark: 'none',
    rules: ['H11', 'H15', 'H12', 'H14', 'H13'],
  },
];

export function statusOfRule(rule: string): StatusGroup {
  const group = STATUS_GROUPS.find((g) => g.rules.includes(rule));
  if (!group) throw new Error(`No status group holds the headline rule ${rule}`);
  return group;
}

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
