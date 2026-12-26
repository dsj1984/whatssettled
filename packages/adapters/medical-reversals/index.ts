import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Medical practices that were in use until a trial found that they do no good, by one review of
 * three journals. The questions are ours. Left out: practices that a later trial supports again,
 * and trials that ask the same question as another.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'medical-reversal',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 300, maxChangePct: 10, maxGonePct: 5 },
});
