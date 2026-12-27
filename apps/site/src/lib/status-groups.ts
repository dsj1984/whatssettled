/** The words of a status. Browsers load this file, so what they do not need is in status-kinds.ts. */
export interface StatusGroup {
  slug: string;
  name: string;
  /** For a row in a list, beside its mark. */
  short: string;
}

/**
 * One group per kind of evidence on record. Settled comes first, and then the strongest
 * disagreement. The catalog keeps one bit for each, see `Columns.statuses`.
 */
export const STATUS_GROUPS: readonly StatusGroup[] = [
  {
    slug: 'settled',
    name: 'Settled',
    short: 'Settled',
  },
  {
    slug: 'conflicting',
    name: 'Conflicting claims',
    short: 'Conflicting claims',
  },
  {
    slug: 'disputed',
    name: 'Claimed, and disputed',
    short: 'Disputed',
  },
  {
    slug: 'accepted',
    name: 'Accepted by the field',
    short: 'Accepted by the field',
  },
  {
    slug: 'checked-and-read',
    name: 'Claimed, checked and read',
    short: 'Checked and read',
  },
  {
    slug: 'read-by-an-expert',
    name: 'Claimed and read by an expert',
    short: 'Read by an expert',
  },
  {
    slug: 'independently-checked',
    name: 'Claimed and independently checked',
    short: 'Independently checked',
  },
  {
    slug: 'checked-by-its-authors',
    name: 'Claimed, checked only by its authors',
    short: 'Checked by its authors',
  },
  {
    slug: 'not-checked',
    name: 'Claimed, not checked',
    short: 'Claimed, not checked',
  },
  {
    slug: 'not-public',
    name: 'Claimed, not public',
    short: 'Claimed, not public',
  },
  {
    slug: 'settled-elsewhere',
    name: 'Listed as settled, and sources differ',
    short: 'Listed as settled',
  },
  {
    slug: 'open',
    name: 'Open',
    short: 'Open',
  },
  {
    slug: 'retracted',
    name: 'Retracted',
    short: 'Retracted',
  },
  {
    slug: 'mixed-results',
    name: 'Reported, with mixed results since',
    short: 'Mixed results',
  },
  {
    slug: 'not-found-again',
    name: 'Tested and not found',
    short: 'Tested, not found',
  },
  {
    slug: 'found-again',
    name: 'Reported and found again',
    short: 'Found again',
  },
  {
    slug: 'no-outside-repeat',
    name: 'Reported, no outside repeat',
    short: 'No outside repeat',
  },
  {
    slug: 'disputed-in-lists',
    name: 'Listed, and disputed',
    short: 'Listed, and disputed',
  },
  {
    slug: 'listed-as-refuted',
    name: 'Listed as refuted',
    short: 'Listed as refuted',
  },
  {
    slug: 'listed-as-confirmed',
    name: 'Listed as confirmed',
    short: 'Listed as confirmed',
  },
  {
    slug: 'evidence-supports',
    name: 'Supported by a review of the evidence',
    short: 'Evidence supports it',
  },
  {
    slug: 'recommended',
    name: 'Recommended by an expert panel',
    short: 'Experts recommend it',
  },
  {
    slug: 'advised-against',
    name: 'Advised against by an expert panel',
    short: 'Experts advise against it',
  },
  {
    slug: 'weakly-recommended',
    name: 'Weakly recommended by an expert panel',
    short: 'Weakly recommended',
  },
  {
    slug: 'weakly-advised-against',
    name: 'Weakly advised against by an expert panel',
    short: 'Weakly advised against',
  },
  {
    slug: 'approved',
    name: 'Approved by a regulator',
    short: 'Regulator approved it',
  },
  {
    slug: 'rejected',
    name: 'Rejected by a regulator',
    short: 'Regulator rejected it',
  },
  {
    slug: 'some-evidence',
    name: 'Supported by some evidence',
    short: 'Some evidence',
  },
  {
    slug: 'unlikely',
    name: 'Considered unlikely',
    short: 'Considered unlikely',
  },
  {
    slug: 'no-clear-answer',
    name: 'Studied, with no clear answer',
    short: 'No clear answer',
  },
  {
    slug: 'candidate',
    name: 'Listed as a candidate',
    short: 'Candidate',
  },
  {
    slug: 'rated',
    name: 'Stated with a confidence rating',
    short: 'Rated by confidence',
  },
  {
    slug: 'broken',
    name: 'Listed as broken or weakened',
    short: 'Broken or weakened',
  },
  {
    slug: 'quantum-breakable',
    name: 'Breakable by a quantum computer',
    short: 'Quantum computer breaks it',
  },
  {
    slug: 'agencies-differ',
    name: 'National agencies differ',
    short: 'Agencies differ',
  },
  {
    slug: 'agencies-agree',
    name: 'National agencies agree',
    short: 'Agencies agree',
  },
  {
    slug: 'no-serious-attack',
    name: 'No serious attack listed',
    short: 'No serious attack listed',
  },
  {
    slug: 'sources-differ',
    name: 'Scholars give different dates',
    short: 'Dates differ',
  },
  {
    slug: 'no-difference',
    name: 'Scholars do not differ on dates',
    short: 'Dates do not differ',
  },
  {
    slug: 'approval-withdrawn',
    name: 'Approved early, then withdrawn',
    short: 'Approval withdrawn',
  },
  {
    slug: 'approved-and-confirmed',
    name: 'Approved early, benefit confirmed',
    short: 'Benefit confirmed',
  },
  {
    slug: 'approved-early',
    name: 'Approved early, trials not finished',
    short: 'Trials not finished',
  },
  {
    slug: 'partly-settled',
    name: 'Settled in part',
    short: 'Settled in part',
  },
  {
    slug: 'can-be-cured',
    name: 'Can be cured',
    short: 'Can be cured',
  },
  {
    slug: 'cured-in-some-cases',
    name: 'Can be cured in some cases',
    short: 'Cured in some cases',
  },
  {
    slug: 'no-cure-yet',
    name: 'No cure yet',
    short: 'No cure yet',
  },
  {
    slug: 'no-medicine-yet',
    name: 'No approved medicine found',
    short: 'No approved medicine',
  },
  {
    slug: 'most-get-better',
    name: 'Most people get better',
    short: 'Most get better',
  },
  {
    slug: 'can-be-treated',
    name: 'Can be treated',
    short: 'Can be treated',
  },
];

/** Statuses that answer a reader in the same way. */
export interface StatusFamily {
  slug: string;
  name: string;
  /** Slugs in STATUS_GROUPS. The first lends its icon. */
  groups: readonly [string, ...string[]];
}

/** What the filters offer first. Each status is in exactly one, and a list still shows the status itself. */
export const STATUS_FAMILIES: readonly StatusFamily[] = [
  { slug: 'settled', name: 'Settled', groups: ['settled', 'accepted', 'can-be-cured'] },
  {
    slug: 'held-up',
    name: 'Held up',
    groups: [
      'found-again',
      'checked-and-read',
      'read-by-an-expert',
      'independently-checked',
      'listed-as-confirmed',
      'evidence-supports',
      'recommended',
      'approved',
      'approved-and-confirmed',
      'agencies-agree',
      'no-difference',
    ],
  },
  {
    slug: 'open',
    name: 'Open',
    groups: [
      'open',
      'no-clear-answer',
      'partly-settled',
      'no-cure-yet',
      'cured-in-some-cases',
      'no-medicine-yet',
      'most-get-better',
      'can-be-treated',
    ],
  },
  {
    slug: 'waiting',
    name: 'Waiting for a check',
    groups: [
      'no-outside-repeat',
      'checked-by-its-authors',
      'not-checked',
      'not-public',
      'candidate',
      'some-evidence',
      'unlikely',
      'weakly-recommended',
      'weakly-advised-against',
      'approved-early',
    ],
  },
  {
    slug: 'disputed',
    name: 'Disputed or mixed',
    groups: [
      'disputed',
      'conflicting',
      'settled-elsewhere',
      'mixed-results',
      'disputed-in-lists',
      'agencies-differ',
      'sources-differ',
    ],
  },
  {
    slug: 'did-not-hold-up',
    name: 'Did not hold up',
    groups: [
      'not-found-again',
      'listed-as-refuted',
      'advised-against',
      'rejected',
      'retracted',
      'broken',
      'quantum-breakable',
      'approval-withdrawn',
    ],
  },
  { slug: 'under-review', name: 'Under review', groups: ['rated', 'no-serious-attack'] },
];

export function familyOf(status: string | null): StatusFamily | undefined {
  return STATUS_FAMILIES.find((family) => status !== null && family.groups.includes(status));
}

/** Yes-or-no filters that work beside a field and a status. */
export const WITH_GROUPS = [
  {
    slug: 'a-disagreement',
    name: 'Sources disagree',
    note: 'At least two sources differ. Each page says how, and why',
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
  {
    slug: 'good-for-ai',
    name: 'Good for AI',
    note: 'Open problems where a computer can check an answer. That does not make them easy',
  },
] as const;
export type WithSlug = (typeof WITH_GROUPS)[number]['slug'];
