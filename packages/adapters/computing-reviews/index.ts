import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * AI, robots, software, search, forecasting, decisions and statistics, by papers that pool the studies of others or compare
 * methods on many sets of data. Only what a paper itself concludes is read.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'computing-review',
  // Each result names its own.
  subfield: null,
  calledPaper: true,
  guards: { minRecords: 100, maxChangePct: 10, maxGonePct: 5 },
});
