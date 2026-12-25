import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of biology and neuroscience, as reviews in journals list them. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '1',
  keyPrefix: 'biology-question',
  guards: { minRecords: 900, maxChangePct: 10, maxGonePct: 5 },
});
