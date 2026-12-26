import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of the humanities, accounting, development and geography, as papers call them open. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '2',
  keyPrefix: 'humanities-question',
  guards: { minRecords: 125, maxChangePct: 10, maxGonePct: 5 },
});
