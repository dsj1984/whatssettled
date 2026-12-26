import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What works in health, by systematic reviews under CC BY that grade how sure they are, Cochrane's
 * included. High certainty gives an answer, moderate certainty a rating, and low certainty no page.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'health-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 90, maxChangePct: 10, maxGonePct: 5 },
});
