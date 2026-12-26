import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Animals and their care, plants, and what helps wildlife recover, by reviews that pool the studies of
 * others. Only what a review itself concludes is read.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'life-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 120, maxChangePct: 10, maxGonePct: 5 },
});
