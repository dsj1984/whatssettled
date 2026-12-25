import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What works on energy, nature, farming, safety and crime, by reviews that pool the studies
 * of others. Only what a review itself concludes is read. Schools and medicine are left out.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'policy-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 60, maxChangePct: 10, maxGonePct: 5 },
});
