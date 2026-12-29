import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What papers found about old roads, wrecks, scripts, manuscripts, films, museums and the care of
 * old things, what nobody has explained yet, and what is proved in ethics and philosophy. One file for each paper.
 */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '5',
  keyPrefix: 'culture-answer',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 85, maxChangePct: 10, maxGonePct: 5 },
});
