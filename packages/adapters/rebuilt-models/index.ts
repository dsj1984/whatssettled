import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Computer models and learning programs that others built or ran again, to see whether the results
 * of the first paper hold. The papers appear in a journal made for this.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'rebuilt-model',
  subfield: 'own:computational-science',
  calledPaper: true,
  guards: { minRecords: 55, maxChangePct: 10, maxGonePct: 5 },
});
