import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Who was first with a discovery or an invention, and which finds were frauds. By Wikipedia's
 * articles, in our words. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'science-history',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 70, maxChangePct: 10, maxGonePct: 5 },
});
