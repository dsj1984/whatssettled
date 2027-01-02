import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Which actions help wildlife, as panels of experts rated the studies for the book. Beneficial is found
 * and likely to be beneficial a candidate. Unknown effectiveness is open. The keys end with the number
 * that the book gives an action, after the chapter, since one action can be in two chapters. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'conservation-actions',
  guards: { minRecords: 1400, maxChangePct: 10, maxGonePct: 5 },
});
