import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What works on energy, nature, farming, schools, safety, crime, homelessness and poverty, by reviews
 * that pool the studies of others. Only what a review itself concludes is read. Medicine is left out.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'policy-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 130, maxChangePct: 10, maxGonePct: 5 },
});
