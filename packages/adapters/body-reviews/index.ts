import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * How the body and the brain are built, grow, work and age, by reviews that pool the studies of
 * others. Treatments, and what makes people ill, are in `health-reviews`, which asks for certainty.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'body-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 25, maxChangePct: 20, maxGonePct: 5 },
});
