import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The power grid, factories, machines, buildings, transport, devices for the body and waste, by reviews and
 * by tests that many laboratories took part in. Only what a paper itself concludes is read. */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'engineering-review',
  // Each result names its own.
  subfield: null,
  guards: { minRecords: 110, maxChangePct: 10, maxGonePct: 5 },
});
