import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What studies together say about work, money, homes, cities, migration, media, politics, growing
 * older and research itself, by reviews that pool the studies of others. Only what a review itself
 * concludes is read.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'society-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 320, maxChangePct: 10, maxGonePct: 5 },
});
