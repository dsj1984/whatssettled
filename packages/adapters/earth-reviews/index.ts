import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Water, oceans, weather, natural hazards, maps and fossils. A review or a long record of measurements can
 * support or reject a claim. A single study of a debated question is mostly a candidate. */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'earth-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 135, maxChangePct: 10, maxGonePct: 5 },
});
