import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of medicine, as reviews and groups of patients and doctors list them. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '1',
  keyPrefix: 'medicine-question',
  guards: { minRecords: 470, maxChangePct: 10, maxGonePct: 5 },
});
