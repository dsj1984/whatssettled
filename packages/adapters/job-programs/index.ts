import { defineRatingAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What helps people on low incomes to work and earn, as the Pathways to Work Clearinghouse rates it.
 * "Supported" can rest on one study. A rating of "Insufficient evidence" is left out of the copy.
 */
export const adapter = defineRatingAdapter({
  manifest,
  parserVersion: '2',
  keyPrefix: 'job-program',
  subfield: 'own:jobs',
  ratings: {
    'Well-supported': 'confirmed',
    Supported: 'candidate',
    'Mixed support': 'mixed',
    // Its own words: "the program is unlikely to improve a given outcome".
    'Not supported': 'unlikely',
  },
  guards: { minRecords: 360, maxChangePct: 10, maxGonePct: 5 },
});
