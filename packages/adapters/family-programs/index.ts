import { defineRatingAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What helps families to keep their children safe at home, as the Title IV-E Clearinghouse rates it.
 * "Supported" and "promising" ask for one good study. A program that does not meet the criteria is here only when its studies count and found no good effect.
 */
export const adapter = defineRatingAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'family-program',
  subfield: 'own:families',
  ratings: {
    'Well-supported': 'confirmed',
    Supported: 'candidate',
    Promising: 'candidate',
    'Does Not Currently Meet Criteria': 'not_replicated',
  },
  guards: { minRecords: 115, maxChangePct: 10, maxGonePct: 5 },
});
