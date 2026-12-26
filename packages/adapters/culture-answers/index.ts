import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What papers found about old roads, wrecks, scripts, manuscripts, films, museums and the care of
 * old things. One file for each paper.
 */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'culture-answer',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 65, maxChangePct: 10, maxGonePct: 5 },
});
