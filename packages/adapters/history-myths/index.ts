import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Old beliefs about history, the arts and the origin of words, and what historians say instead. By
 * Wikipedia's lists of common misconceptions, in our words. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'history-myth',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 150, maxChangePct: 10, maxGonePct: 5 },
});
