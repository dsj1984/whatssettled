import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Whether a British museum should return a work lost in the Nazi era, by the reports of the panel that
 * advises the government. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'spoliation-panel',
  tier: 'by subject',
  guards: { minRecords: 20, maxChangePct: 10, maxGonePct: 5 },
});
