import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Open questions on how people learn, work, buy, live together and are governed, as papers call
 * them open.
 */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '2',
  keyPrefix: 'society-question',
  guards: { minRecords: 150, maxChangePct: 10, maxGonePct: 5 },
});
