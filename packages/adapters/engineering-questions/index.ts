import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of energy and engineering, each with the sentence that calls it open. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '2',
  keyPrefix: 'engineering-question',
  guards: { minRecords: 190, maxChangePct: 10, maxGonePct: 5 },
});
