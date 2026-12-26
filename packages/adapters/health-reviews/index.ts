import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What works in health, by systematic reviews under CC BY, Cochrane's included. High certainty gives
 * an answer, moderate certainty a rating, and low certainty no page. A review that does not grade its
 * certainty gives some evidence at most, and only where its pooled studies point one way.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'health-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 230, maxChangePct: 10, maxGonePct: 5 },
});
