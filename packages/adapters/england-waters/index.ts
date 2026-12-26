import { defineTopicLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The official grade of every river, lake, estuary, coast and body of groundwater in England in 2025, by
 * catchment. Cycle 4 of the file has them all, and agrees with cycle 3 where both have a grade. */
export const adapter = defineTopicLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'england-water',
  value: 'solved_unspecified',
  guards: { minRecords: 110, maxChangePct: 10, maxGonePct: 5 },
});
