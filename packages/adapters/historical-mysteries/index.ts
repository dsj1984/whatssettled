import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Who somebody was, how somebody died, where a ship went down and where a people came from. By
 * Wikipedia's articles, in our words. Crimes of recent decades are left out, because families still live
 * with them. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'historical-mystery',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 120, maxChangePct: 10, maxGonePct: 5 },
});
