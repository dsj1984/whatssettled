const DRUGS = 'https://www.fda.gov/drugs';
const CANCER = `${DRUGS}/cancer-approvals`;
const OTHER = `${DRUGS}/accelerated-approval-program`;
const DISORDERS = 'non-malignant-hematological-neurological-and-other-disorder-indications';

/** What the FDA calls each kind of list. This is its word for the state of an approval. */
export const WORDS = ['Ongoing', 'Verified Clinical Benefit', 'Withdrawn'] as const;
export const GROUPS = ['cancer', 'infection', 'other'] as const;

interface ListPage {
  readonly url: string;
  readonly group: (typeof GROUPS)[number];
  readonly word: (typeof WORDS)[number];
}

/**
 * Every list but one. "Other cancer accelerated approvals" is left out, because it holds
 * new doses and forms of drugs that are in the lists already.
 */
export const LISTS: Readonly<Record<string, ListPage>> = {
  'cancer-ongoing': {
    url: `${CANCER}/ongoing-cancer-accelerated-approvals`,
    group: 'cancer',
    word: 'Ongoing',
  },
  'cancer-verified': {
    url: `${CANCER}/verified-clinical-benefit-cancer-accelerated-approvals`,
    group: 'cancer',
    word: 'Verified Clinical Benefit',
  },
  'cancer-withdrawn': {
    url: `${CANCER}/withdrawn-cancer-accelerated-approvals`,
    group: 'cancer',
    word: 'Withdrawn',
  },
  'infection-ongoing': {
    url: `${OTHER}/ongoing-infectious-disease-accelerated-approvals-excluding-vaccines`,
    group: 'infection',
    word: 'Ongoing',
  },
  'infection-verified': {
    url: `${OTHER}/verified-clinical-benefit-infectious-disease-accelerated-approvals-excluding-vaccines`,
    group: 'infection',
    word: 'Verified Clinical Benefit',
  },
  'infection-withdrawn': {
    url: `${OTHER}/withdrawn-infectious-disease-accelerated-approvals`,
    group: 'infection',
    word: 'Withdrawn',
  },
  'vaccine-ongoing': {
    url: `${OTHER}/ongoing-infectious-disease-accelerated-approvals-vaccines`,
    group: 'infection',
    word: 'Ongoing',
  },
  'vaccine-verified': {
    url: `${OTHER}/verified-clinical-benefit-infectious-disease-accelerated-approvals-vaccines`,
    group: 'infection',
    word: 'Verified Clinical Benefit',
  },
  'other-ongoing': {
    url: `${OTHER}/ongoing-${DISORDERS}-accelerated`,
    group: 'other',
    word: 'Ongoing',
  },
  'other-verified': {
    url: `${OTHER}/verified-clinical-benefit-${DISORDERS}`,
    group: 'other',
    word: 'Verified Clinical Benefit',
  },
  'other-withdrawn': {
    url: `${OTHER}/withdrawn-${DISORDERS}-accelerated`,
    group: 'other',
    word: 'Withdrawn',
  },
};
