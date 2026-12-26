import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Whether a work goes back to those who lost it. By Wikipedia's list of claims for art that the Nazis
 * looted, and its articles on objects that countries ask for. Court cases stand as they did at the end
 * of 2026. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'looted-art',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 190, maxChangePct: 10, maxGonePct: 5 },
});
