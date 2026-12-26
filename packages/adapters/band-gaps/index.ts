import { defineTopicLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Measured band gaps of inorganic compounds, by their chemistry. Most were measured once, so no page is
 * settled in full. Compounds listed with a gap of zero are left out, because that can also mean missing data. */
export const adapter = defineTopicLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'band-gap',
  value: 'partly_settled',
  guards: { minRecords: 14, maxChangePct: 10, maxGonePct: 5 },
});
