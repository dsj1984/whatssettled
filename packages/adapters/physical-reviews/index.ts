import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Water, carbon removal, building materials, forensic science and how well laboratories agree, by reviews and
 * by tests that many laboratories took part in. Only what a paper itself concludes is read. */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '3',
  keyPrefix: 'physical-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 145, maxChangePct: 10, maxGonePct: 5 },
});
