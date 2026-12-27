/** Words for fields where a finding is tested by repeating the study. See SPEC 4.11. */
export const empirical = {
  /** What a source with a verdict of its own can say about a finding. */
  positions: [
    'candidate',
    'reported',
    'confirmed',
    'mixed',
    'not_replicated',
    // It is thought not to be so, and nobody has ruled it out.
    'unlikely',
    // The studies were weighed together and point neither way.
    'inconclusive',
    'disputed',
    'refuted',
    'retracted',
    // A reference work says that a puzzle was solved, or that science gave up a theory.
    'solved_unspecified',
    // The page is about a topic, and part of what the source lists there is settled.
    'partly_settled',
    // It lists the question as open. We have not looked for an answer since.
    'stated_open',
    'discarded',
    // It earned a prize, which honors the work and does not say that the answer is final.
    'awarded',
    // An official assessment rates how sure it is. It confirms nothing.
    'assessed_high',
    'assessed_medium',
    'assessed_low',
    // A regulator let a drug be sold before the trials that must confirm its benefit were done.
    'approved_early',
    'benefit_verified',
    'approval_withdrawn',
  ],
  /** A paper reports a finding. A repeat of it is a check of that claim, not a claim of its own. */
  effects: ['reports'],
} as const;
