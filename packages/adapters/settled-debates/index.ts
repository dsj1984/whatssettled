import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Debates that a later paper calls settled, with its sentence. The paper reports what others showed: a paper
 * that says it has settled a question itself is left out. */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'settled-debate',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 50, maxChangePct: 10, maxGonePct: 5 },
});
