/**
 * What the word of a source rests on, where that is more than a list of what specialists have
 * found. A review of studies, the advice of a panel and the decision of an office are different
 * kinds of knowledge, so a page says which it is. See SPEC 4.11.
 */
export type VerdictKind =
  /** Somebody weighed the studies together and says how strong they are. */
  | 'evidence'
  /** An organization answers a question that people ask, from what its field knows. */
  | 'answer'
  /** A panel of experts tells people what to do. */
  | 'advice'
  /** An office allows something, or refuses it. */
  | 'regulator'
  /** A health agency says whether a disease can be cured. */
  | 'cure'
  /** The lists of regulators name a medicine for a disease, or none. */
  | 'medicine';

/** By the ID of the source. A source that is not here keeps a list. */
const KINDS: Readonly<Record<string, VerdictKind>> = {
  'activity-guidelines': 'evidence',
  'body-reviews': 'evidence',
  civic: 'evidence',
  'clingen-variants': 'evidence',
  'climate-answers': 'answer',
  'community-guide': 'advice',
  'crime-solutions': 'evidence',
  'crypto-status': 'regulator',
  'dietary-guidelines': 'evidence',
  'earth-answers': 'answer',
  'earth-reviews': 'evidence',
  'ema-decisions': 'regulator',
  'engineering-reviews': 'evidence',
  'environment-reviews': 'evidence',
  'epa-iris': 'evidence',
  'epa-lead': 'evidence',
  'eu-health-claims': 'regulator',
  'family-programs': 'evidence',
  'fda-dilirank': 'evidence',
  'forensic-methods': 'evidence',
  'health-reviews': 'evidence',
  'job-programs': 'evidence',
  'life-reviews': 'evidence',
  livertox: 'evidence',
  'medical-reversals': 'evidence',
  medlineplus: 'cure',
  'ntp-carcinogens': 'evidence',
  orphanet: 'medicine',
  'physical-reviews': 'evidence',
  'policy-reviews': 'evidence',
  'research-methods': 'evidence',
  'road-safety': 'evidence',
  'society-reviews': 'evidence',
  uspstf: 'advice',
  'va-dod-guidelines': 'advice',
  'weather-attribution': 'evidence',
  'wwc-guides': 'evidence',
  'wwc-programs': 'evidence',
  'youth-violence': 'evidence',
};

export function verdictKindOf(source: string): VerdictKind | null {
  return Object.hasOwn(KINDS, source) ? (KINDS[source] ?? null) : null;
}

/** Our word for what such a source says, by our word for what a list says. */
export const VERDICT_WORDS: Readonly<Record<VerdictKind, Readonly<Record<string, string>>>> = {
  evidence: {
    confirmed: 'supported by the evidence',
    candidate: 'supported by some evidence',
    stated_open: 'too little evidence to say',
  },
  answer: { not_replicated: 'no' },
  advice: {
    confirmed: 'recommended',
    candidate: 'weakly recommended',
    disputed: 'weakly advised against',
    not_replicated: 'advised against',
    stated_open: 'too little evidence to say',
  },
  regulator: { confirmed: 'approved', refuted: 'rejected' },
  cure: {
    solved_unspecified: 'wiped out',
    confirmed: 'can be cured',
    mixed: 'can be cured in some cases',
    stated_open: 'no cure yet',
    candidate: 'most people get better',
    reported: 'can be treated',
  },
  medicine: { confirmed: 'a medicine is approved', stated_open: 'no approved medicine found' },
};
