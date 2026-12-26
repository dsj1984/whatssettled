import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Farming, soil, forests, rivers, seas and wildlife, by reviews that pool the studies of others. Only
 * what a review itself concludes is read.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'environment-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 119, maxChangePct: 10, maxGonePct: 5 },
});
